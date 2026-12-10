import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  Text as RNText,
  View,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useApp } from '@/state/app';
import { radius, spacing, typeScale, type TypeVariant } from '@/theme/tokens';
import type { InfoState } from '@/core';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useApp();
  return <Ionicons name={name} size={size} color={color ?? colors.text} accessibilityElementsHidden importantForAccessibility="no" />;
}

type Tone = 'default' | 'muted' | 'faint' | 'primary' | 'accent' | 'danger' | 'onPrimary' | 'warning' | 'success';

export function Text({
  variant = 'body',
  tone = 'default',
  style,
  center,
  ...rest
}: TextProps & { variant?: TypeVariant; tone?: Tone; center?: boolean }) {
  const { colors, font, lang } = useApp();
  const t = typeScale[variant];
  const color = {
    default: colors.text,
    muted: colors.textMuted,
    faint: colors.textFaint,
    primary: colors.primary,
    accent: colors.accent,
    danger: colors.danger,
    onPrimary: colors.onPrimary,
    warning: colors.warning,
    success: colors.success,
  }[tone];
  // Bengali script needs a taller line box to avoid clipping matras.
  const lineHeight = lang === 'bn' ? Math.round(t.line * 1.18) : t.line;
  const base: TextStyle = { fontFamily: font[t.weight], fontSize: t.size, lineHeight, color, textAlign: center ? 'center' : undefined };
  return <RNText maxFontSizeMultiplier={1.6} {...rest} style={[base, style]} />;
}

export function Card({ children, style, onPress, padded = true, accessibilityLabel }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; padded?: boolean; accessibilityLabel?: string }) {
  const { colors } = useApp();
  const base: ViewStyle = {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: padded ? spacing.lg : 0,
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [base, style, pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] }]}
    >
      {children}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  icon,
  variant = 'primary',
  disabled,
  loading,
  style,
  compact,
}: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  const { colors } = useApp();
  const bg = { primary: colors.primary, secondary: colors.primarySoft, ghost: 'transparent', danger: colors.dangerSoft }[variant];
  const fg = { primary: colors.onPrimary, secondary: colors.primary, ghost: colors.primary, danger: colors.danger }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [
        {
          minHeight: compact ? 40 : 50,
          paddingHorizontal: compact ? spacing.md : spacing.xl,
          borderRadius: radius.md,
          backgroundColor: bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          opacity: disabled ? 0.45 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <RNTextLabel color={fg} label={label} />
    </Pressable>
  );
}

function RNTextLabel({ label, color }: { label: string; color: string }) {
  return (
    <Text variant="bodyStrong" style={{ color }} numberOfLines={1}>
      {label}
    </Text>
  );
}

export function Chip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress?.();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: spacing.md,
        minHeight: 36,
        borderRadius: radius.pill,
        backgroundColor: selected ? colors.primary : colors.surfaceAlt,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.border,
      }}
    >
      {icon ? <Icon name={icon} size={15} color={selected ? colors.onPrimary : colors.textMuted} /> : null}
      <Text variant="callout" style={{ color: selected ? colors.onPrimary : colors.text }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Every number that might be mistaken for live data carries one of these. */
export function InfoBadge({ state, label }: { state: InfoState; label?: string }) {
  const { colors, t } = useApp();
  const map: Record<InfoState, { bg: string; fg: string; icon: IconName; text: string }> = {
    'official-live': { bg: colors.successSoft, fg: colors.success, icon: 'radio', text: t('common.officialLive') },
    estimated: { bg: colors.warningSoft, fg: colors.warning, icon: 'time-outline', text: t('common.estimated') },
    cached: { bg: colors.infoSoft, fg: colors.info, icon: 'cloud-offline-outline', text: t('common.cached') },
    manual: { bg: colors.surfaceAlt, fg: colors.textMuted, icon: 'create-outline', text: t('common.manual') },
    unavailable: { bg: colors.surfaceAlt, fg: colors.textFaint, icon: 'remove-circle-outline', text: t('common.unavailable') },
  };
  const m = map[state];
  return (
    <View
      accessible
      accessibilityLabel={label ?? m.text}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: m.bg, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 }}
    >
      <Icon name={m.icon} size={12} color={m.fg} />
      <Text variant="micro" style={{ color: m.fg }}>
        {label ?? m.text}
      </Text>
    </View>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xl, marginBottom: spacing.sm }}>
      <Text variant="headline" accessibilityRole="header">
        {title}
      </Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={12} accessibilityRole="button">
          <Text variant="callout" tone="primary">
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Row({
  icon,
  title,
  subtitle,
  right,
  onPress,
  iconColor,
  iconBg,
}: {
  icon?: IconName;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  iconColor?: string;
  iconBg?: string;
}) {
  const { colors } = useApp();
  const content = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, minHeight: 52 }}>
      {icon ? (
        <View style={{ width: 38, height: 38, borderRadius: radius.sm, backgroundColor: iconBg ?? colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={19} color={iconColor ?? colors.primary} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? (
          <Text variant="caption" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? <Icon name="chevron-forward" size={18} color={colors.textFaint} /> : null)}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      {content}
    </Pressable>
  );
}

export function Divider() {
  const { colors } = useApp();
  return <View style={{ height: 1, backgroundColor: colors.border }} />;
}

export function Skeleton({ height = 16, width = '100%', style }: { height?: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  const { colors } = useApp();
  const opacity = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View accessibilityElementsHidden style={[{ height, width, borderRadius: 8, backgroundColor: colors.surfaceAlt, opacity }, style]} />;
}

export function EmptyState({ icon, title, body, action, onAction }: { icon: IconName; title: string; body?: string; action?: string; onAction?: () => void }) {
  const { colors } = useApp();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg, gap: spacing.sm }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm }}>
        <Icon name={icon} size={30} color={colors.primary} />
      </View>
      <Text variant="headline" center>
        {title}
      </Text>
      {body ? (
        <Text tone="muted" center>
          {body}
        </Text>
      ) : null}
      {action && onAction ? <Button label={action} onPress={onAction} variant="secondary" style={{ marginTop: spacing.md }} /> : null}
    </View>
  );
}

export function Notice({ tone = 'info', icon, children }: { tone?: 'info' | 'warning' | 'danger' | 'success'; icon?: IconName; children: ReactNode }) {
  const { colors } = useApp();
  const c = {
    info: [colors.infoSoft, colors.info],
    warning: [colors.warningSoft, colors.warning],
    danger: [colors.dangerSoft, colors.danger],
    success: [colors.successSoft, colors.success],
  }[tone];
  return (
    <View accessibilityRole="text" style={{ flexDirection: 'row', gap: spacing.sm, backgroundColor: c[0], padding: spacing.md, borderRadius: radius.md, alignItems: 'flex-start' }}>
      <Icon name={icon ?? (tone === 'info' ? 'information-circle' : tone === 'success' ? 'checkmark-circle' : 'warning')} size={18} color={c[1]} />
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <Text variant="callout">{children}</Text> : children}</View>
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const { colors } = useApp();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 3 }}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              onChange(o.value);
            }}
            style={{ flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: selected ? colors.surface : 'transparent' }}
          >
            <Text variant="callout" tone={selected ? 'default' : 'muted'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="headline">{value}</Text>
      {hint ? (
        <Text variant="micro" tone="faint">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
