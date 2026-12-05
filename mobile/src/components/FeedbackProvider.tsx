import { Ionicons } from '@expo/vector-icons';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, MONO_FONT } from '../theme/tokens';

export type FeedbackTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  title: string;
  message?: string;
  tone?: FeedbackTone;
  durationMs?: number;
}

export interface DialogOptions {
  title: string;
  message: string;
  tone?: FeedbackTone;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  hideCancel?: boolean;
}

interface FeedbackContextValue {
  showToast: (options: ToastOptions) => void;
  showDialog: (options: DialogOptions) => Promise<boolean>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const TONE_META: Record<
  FeedbackTone,
  {
    color: string;
    dim: string;
    border: string;
    icon: keyof typeof Ionicons.glyphMap;
  }
> = {
  success: {
    color: COLORS.emerald,
    dim: COLORS.emeraldDim,
    border: COLORS.emeraldBorder,
    icon: 'checkmark-circle',
  },
  error: {
    color: COLORS.rose,
    dim: COLORS.roseDim,
    border: COLORS.roseBorder,
    icon: 'alert-circle',
  },
  warning: {
    color: COLORS.amber,
    dim: COLORS.amberDim,
    border: COLORS.amberBorder,
    icon: 'warning',
  },
  info: {
    color: COLORS.cyan,
    dim: COLORS.cyanDim,
    border: COLORS.cyanBorder,
    icon: 'radio-button-on',
  },
};

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<(ToastOptions & { id: number }) | null>(null);
  const [dialog, setDialog] = useState<DialogOptions | null>(null);

  const slideAnim = useRef(new Animated.Value(-24)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialogResolveRef = useRef<((value: boolean) => void) | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const dismissToast = useCallback(() => {
    clearTimer();
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -20,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) setToast(null);
    });
  }, [clearTimer, opacityAnim, slideAnim]);

  const showToast = useCallback(
    (options: ToastOptions) => {
      clearTimer();
      const next = { ...options, id: Date.now() };
      setToast(next);
      slideAnim.setValue(-24);
      opacityAnim.setValue(0);

      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          tension: 90,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();

      timerRef.current = setTimeout(() => {
        dismissToast();
      }, options.durationMs ?? 3200);
    },
    [clearTimer, dismissToast, opacityAnim, slideAnim],
  );

  const showDialog = useCallback((options: DialogOptions): Promise<boolean> => {
    if (dialogResolveRef.current) {
      dialogResolveRef.current(false);
      dialogResolveRef.current = null;
    }
    setDialog(options);
    return new Promise<boolean>((resolve) => {
      dialogResolveRef.current = resolve;
    });
  }, []);

  const resolveDialog = useCallback((accepted: boolean) => {
    const resolver = dialogResolveRef.current;
    dialogResolveRef.current = null;
    setDialog(null);
    resolver?.(accepted);
  }, []);

  useEffect(() => {
    return () => {
      clearTimer();
      if (dialogResolveRef.current) {
        dialogResolveRef.current(false);
        dialogResolveRef.current = null;
      }
    };
  }, [clearTimer]);

  const toastTone = TONE_META[toast?.tone ?? 'info'];
  const dialogTone = TONE_META[dialog?.tone ?? (dialog?.destructive ? 'error' : 'info')];

  return (
    <FeedbackContext.Provider value={{ showToast, showDialog }}>
      {children}

      {toast ? (
        <View
          pointerEvents="box-none"
          style={[styles.toastHost, { top: Math.max(insets.top, 12) + 8 }]}
        >
          <Animated.View
            style={[
              styles.toastCard,
              {
                borderColor: toastTone.border,
                opacity: opacityAnim,
                transform: [{ translateY: slideAnim }],
              },
            ]}
          >
            <Pressable onPress={dismissToast} style={styles.toastInner}>
              <View
                style={[
                  styles.toastIconWrap,
                  { backgroundColor: toastTone.dim, borderColor: toastTone.border },
                ]}
              >
                <Ionicons name={toastTone.icon} size={18} color={toastTone.color} />
              </View>
              <View style={styles.toastCopy}>
                <Text style={styles.toastTitle} numberOfLines={1}>
                  {toast.title}
                </Text>
                {toast.message ? (
                  <Text style={styles.toastMessage} numberOfLines={2}>
                    {toast.message}
                  </Text>
                ) : null}
              </View>
              <Ionicons name="close" size={16} color={COLORS.textDim} />
            </Pressable>
          </Animated.View>
        </View>
      ) : null}

      <Modal
        visible={dialog !== null}
        transparent
        animationType="fade"
        onRequestClose={() => resolveDialog(false)}
      >
        <Pressable style={styles.dialogBackdrop} onPress={() => resolveDialog(false)}>
          <Pressable style={styles.dialogCard} onPress={() => undefined}>
            <View
              style={[
                styles.dialogIconCircle,
                { backgroundColor: dialogTone.dim, borderColor: dialogTone.border },
              ]}
            >
              <Ionicons name={dialogTone.icon} size={26} color={dialogTone.color} />
            </View>

            <Text style={styles.dialogTitle}>{dialog?.title}</Text>
            <Text style={styles.dialogMessage}>{dialog?.message}</Text>

            <View style={styles.dialogActions}>
              {!dialog?.hideCancel ? (
                <Pressable
                  onPress={() => resolveDialog(false)}
                  style={({ pressed }) => [
                    styles.dialogBtn,
                    styles.dialogCancelBtn,
                    pressed && styles.dialogBtnPressed,
                  ]}
                >
                  <Text style={styles.dialogCancelText}>{dialog?.cancelLabel ?? 'Cancel'}</Text>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => resolveDialog(true)}
                style={({ pressed }) => [
                  styles.dialogBtn,
                  dialog?.destructive ? styles.dialogDangerBtn : styles.dialogConfirmBtn,
                  pressed && styles.dialogBtnPressed,
                ]}
              >
                <Text
                  style={[
                    styles.dialogConfirmText,
                    dialog?.destructive ? styles.dialogDangerText : undefined,
                  ]}
                >
                  {dialog?.confirmLabel ?? 'Confirm'}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error('useFeedback must be used within FeedbackProvider');
  }
  return ctx;
}

const styles = StyleSheet.create({
  toastHost: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 9999,
    alignItems: 'center',
  },
  toastCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: 'rgba(17, 17, 20, 0.96)',
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 18,
    elevation: 12,
  },
  toastInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  toastIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastCopy: {
    flex: 1,
    minWidth: 0,
  },
  toastTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  toastMessage: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    padding: 22,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.55,
    shadowRadius: 28,
    elevation: 16,
  },
  dialogIconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  dialogTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  dialogMessage: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 8,
    fontFamily: MONO_FONT,
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
    width: '100%',
  },
  dialogBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  dialogBtnPressed: {
    opacity: 0.8,
  },
  dialogCancelBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderColor: COLORS.border,
  },
  dialogCancelText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  dialogConfirmBtn: {
    backgroundColor: COLORS.cyan,
    borderColor: COLORS.cyan,
  },
  dialogConfirmText: {
    color: COLORS.bg,
    fontSize: 14,
    fontWeight: '800',
  },
  dialogDangerBtn: {
    backgroundColor: COLORS.rose,
    borderColor: COLORS.rose,
  },
  dialogDangerText: {
    color: '#ffffff',
  },
});
