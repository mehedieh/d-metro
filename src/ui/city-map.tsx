import { useMemo, useRef } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { config } from '@/services/config';
import { useApp } from '@/state/app';
import { useNetwork } from '@/state/dataset';
import type { LatLon } from '@/core';

export interface MapPoint extends LatLon {
  id: string;
  label: string;
  kind: 'station' | 'planned' | 'place' | 'destination';
}

/**
 * Geographic map rendered by MapLibre GL JS inside a WebView, using OpenFreeMap vector
 * tiles (OpenStreetMap data, no API key). The provider is configured in services/config.ts.
 * Keeping the map in a WebView avoids a heavy native SDK and keeps APKs small.
 */
export function CityMap({
  user,
  points = [],
  route,
  onPressStation,
  height = 420,
}: {
  user?: LatLon | null;
  points?: MapPoint[];
  route?: LatLon[];
  onPressStation?: (id: string) => void;
  height?: number;
}) {
  const { colors, loc } = useApp();
  const net = useNetwork();
  const ref = useRef<WebView>(null);

  // Serialise first and memoise on the string, so re-renders with equal data never reload the WebView.
  const stations: MapPoint[] = [
    ...net.stations.map((s) => ({ id: s.id, lat: s.lat, lon: s.lon, label: loc(s.name), kind: 'station' as const })),
    ...net.plannedStations.map((s) => ({ id: s.id, lat: s.lat, lon: s.lon, label: loc(s.name), kind: 'planned' as const })),
  ];
  const payload = JSON.stringify({
    line: net.stations.map((s) => [s.lon, s.lat]),
    planned: net.plannedStations.length ? [[net.stations[net.stations.length - 1].lon, net.stations[net.stations.length - 1].lat], ...net.plannedStations.map((s) => [s.lon, s.lat])] : [],
    points: [...stations, ...points],
    user: user ? { lat: Number(user.lat.toFixed(4)), lon: Number(user.lon.toFixed(4)) } : null,
    route: route?.map((p) => [p.lon, p.lat]) ?? null,
    colors: { line: colors.line6, accent: colors.accent, info: colors.info, planned: '#9AA5A1' },
    style: config.mapStyle,
  }).replace(/</g, '\\u003c');
  const html = useMemo(() => {
    return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="${config.mapLibreCss}"/>
<style>html,body,#m{margin:0;height:100%;width:100%;background:#eef2f0}
.lbl{font:600 11px -apple-system,Roboto,sans-serif;background:#fff;padding:2px 6px;border-radius:6px;box-shadow:0 1px 3px rgba(0,0,0,.2);white-space:nowrap}
#err{display:none;position:absolute;inset:0;align-items:center;justify-content:center;font:14px sans-serif;color:#55635E;text-align:center;padding:24px}</style>
</head><body><div id="m"></div><div id="err">Map could not load. Check your internet connection.</div>
<script src="${config.mapLibreJs}"></script>
<script>
(function(){
var D=${payload};
function post(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o));}
if(!window.maplibregl){document.getElementById('err').style.display='flex';post({type:'error'});return;}
var map=new maplibregl.Map({container:'m',style:D.style,center:[90.385,23.80],zoom:11.3,attributionControl:{compact:true}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');
map.on('error',function(){});
map.on('load',function(){
  map.addSource('line',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:D.line}}});
  map.addLayer({id:'line',type:'line',source:'line',paint:{'line-color':D.colors.line,'line-width':6},layout:{'line-cap':'round','line-join':'round'}});
  if(D.planned.length>1){map.addSource('pl',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:D.planned}}});
    map.addLayer({id:'pl',type:'line',source:'pl',paint:{'line-color':D.colors.planned,'line-width':5,'line-dasharray':[1.5,1.5]}});}
  if(D.route){map.addSource('rt',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:D.route}}});
    map.addLayer({id:'rt',type:'line',source:'rt',paint:{'line-color':D.colors.info,'line-width':4,'line-dasharray':[2,1]}});}
  var fc={type:'FeatureCollection',features:D.points.map(function(p){return {type:'Feature',properties:{id:p.id,label:p.label,kind:p.kind},geometry:{type:'Point',coordinates:[p.lon,p.lat]}};})};
  map.addSource('pts',{type:'geojson',data:fc});
  map.addLayer({id:'pts',type:'circle',source:'pts',paint:{
    'circle-radius':['match',['get','kind'],'station',7,'planned',6,'destination',9,5],
    'circle-color':['match',['get','kind'],'station','#ffffff','planned','#ffffff','destination',D.colors.accent,D.colors.info],
    'circle-stroke-color':['match',['get','kind'],'station',D.colors.line,'planned',D.colors.planned,'#ffffff'],
    'circle-stroke-width':3}});
  map.addLayer({id:'lbl',type:'symbol',source:'pts',filter:['in',['get','kind'],['literal',['station','planned','destination']]],
    layout:{'text-field':['get','label'],'text-size':11,'text-offset':[0,1.3],'text-anchor':'top','text-optional':true},
    paint:{'text-color':'#1b2a25','text-halo-color':'#ffffff','text-halo-width':1.5}});
  map.on('click','pts',function(e){var f=e.features&&e.features[0];if(f&&f.properties.kind==='station')post({type:'station',id:f.properties.id});});
  map.on('mouseenter','pts',function(){map.getCanvas().style.cursor='pointer';});
  if(D.user){var el=document.createElement('div');el.style.cssText='width:16px;height:16px;border-radius:50%;background:#2B5FD9;border:3px solid #fff;box-shadow:0 0 0 6px rgba(43,95,217,.25)';
    new maplibregl.Marker({element:el}).setLngLat([D.user.lon,D.user.lat]).addTo(map);}
  var b=new maplibregl.LngLatBounds();D.line.forEach(function(c){b.extend(c);});
  if(D.user)b.extend([D.user.lon,D.user.lat]);D.points.forEach(function(p){if(p.kind!=='station'&&p.kind!=='planned')b.extend([p.lon,p.lat]);});
  if(D.route)D.route.forEach(function(c){b.extend(c);});
  map.fitBounds(b,{padding:40,duration:0,maxZoom:15});
  post({type:'ready'});
});
})();
</script></body></html>`;
  }, [payload]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data) as { type: string; id?: string };
      if (msg.type === 'station' && msg.id) onPressStation?.(msg.id);
    } catch {
      /* ignore malformed messages */
    }
  };

  return (
    <View style={{ height, borderRadius: 20, overflow: 'hidden', backgroundColor: colors.surfaceAlt }}>
      <WebView
        ref={ref}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost/' }}
        onMessage={onMessage}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        // Links inside the map (attribution) open in the system browser, never in the WebView.
        onShouldStartLoadWithRequest={(req) => req.url.startsWith('https://localhost') || req.url === 'about:blank'}
        style={{ backgroundColor: 'transparent' }}
        accessibilityLabel="City map"
      />
    </View>
  );
}
