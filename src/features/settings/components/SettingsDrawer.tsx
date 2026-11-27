"use client";

import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Alert } from "@/components/ui/Feedback";
import { Field, Input } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Segmented";
import type { Effort, ProviderId, Quality, UnitSystem } from "@/domain/schemas";
import { PROVIDER_ORDER, PROVIDERS } from "@/lib/ai/providers";
import { clearAllKeys, listStoredProviders, saveApiKey } from "@/lib/crypto/keystore";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settingsStore";
import { useUIStore } from "@/stores/uiStore";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { DataSection } from "@/features/data/components/DataSection";
import { type TestResult, testConnection } from "../lib/testConnection";

export function SettingsDrawer() {
  const open = useUIStore((s) => s.settingsOpen);
  const setOpen = useUIStore((s) => s.setSettingsOpen);
  const settings = useSettingsStore();
  const [keyDraft, setKeyDraft] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<TestResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const info = PROVIDERS[settings.provider];
  const hasStoredKey = settings.storedKeys.includes(settings.provider);

  useEffect(() => () => abortRef.current?.abort(), []);

  const selectProvider = (id: ProviderId) => {
    abortRef.current?.abort();
    settings.setProvider(id);
    setKeyDraft("");
    setShowKey(false);
    setResult(null);
  };

  const refreshKeys = () => settings.setStoredKeys(listStoredProviders());

  const onSave = async () => {
    setSaving(true);
    try {
      await saveApiKey(settings.provider, keyDraft);
      refreshKeys();
      setKeyDraft("");
      toast.success(
        keyDraft.trim() ? `${info.label} key saved on this device` : `${info.label} key removed`,
      );
    } catch (error) {
      toast.error("Could not save the key", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const onTest = async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setTesting(true);
    setResult(null);
    const outcome = await testConnection(
      settings.provider,
      keyDraft.trim() || undefined,
      controller.signal,
    );
    if (!controller.signal.aborted) {
      setResult(outcome);
      setTesting(false);
    }
  };

  const onClear = async () => {
    const ok = await confirmDialog({
      title: "Remove every saved API key?",
      description:
        "All provider keys and the device encryption key are deleted from this browser. You will need to paste your keys again to run checks.",
      confirmLabel: "Remove keys",
      tone: "danger",
    });
    if (!ok) return;
    await clearAllKeys();
    refreshKeys();
    setKeyDraft("");
    setResult(null);
    toast.success("All keys cleared from this device");
  };

  return (
    <Drawer
      open={open}
      onClose={() => {
        // Don't keep an unsaved key in memory (or on screen) once the drawer closes.
        abortRef.current?.abort();
        setKeyDraft("");
        setShowKey(false);
        setTesting(false);
        setOpen(false);
      }}
      title="Settings"
      description="Bring your own AI key, choose 3D quality and units, and manage your data."
      footer={
        <p className="text-muted flex items-start gap-2 text-xs">
          <Icon name="lock" size={14} className="mt-0.5 shrink-0" />
          Keys are encrypted with AES-GCM using a device key kept in IndexedDB and are never sent to
          any RxGuard server (there isn&apos;t one).
        </p>
      }
    >
      <div className="flex flex-col gap-6">
        <fieldset>
          <legend className="text-fg mb-2 text-sm font-medium">Provider</legend>
          <div className="grid gap-2" role="radiogroup" aria-label="AI provider">
            {PROVIDER_ORDER.map((id) => {
              const p = PROVIDERS[id];
              const selected = id === settings.provider;
              const stored = settings.storedKeys.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => selectProvider(id)}
                  className={cn(
                    "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                    selected
                      ? "border-accent bg-accent-soft"
                      : "border-line hover:border-line-strong",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-1 grid h-4 w-4 shrink-0 place-items-center rounded-full border",
                      selected ? "border-accent" : "border-line-strong",
                    )}
                  >
                    {selected ? <span className="bg-accent h-2 w-2 rounded-full" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="text-fg flex items-center gap-2 text-sm font-semibold">
                      {p.label}
                      {id === "anthropic" ? (
                        <span className="text-accent text-xs font-medium">Default</span>
                      ) : null}
                      {stored || !p.requiresKey ? (
                        <span className="text-minor ml-auto inline-flex items-center gap-1 text-xs font-medium">
                          <Icon name="check" size={13} />{" "}
                          {p.requiresKey ? "Key saved" : "No key needed"}
                        </span>
                      ) : null}
                    </span>
                    <span className="text-muted mt-0.5 block text-xs">{p.notes}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {info.requiresKey ? (
          <Field
            label={`${info.label} API key`}
            hint={
              <>
                {hasStoredKey
                  ? "A key is saved. Enter a new one to replace it, or save empty to remove it. "
                  : ""}
                <a
                  href={info.keyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-accent underline underline-offset-2"
                >
                  Get a key
                </a>
              </>
            }
          >
            {(props) => (
              <div className="flex gap-2">
                <Input
                  {...props}
                  type={showKey ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={hasStoredKey ? "•••••••• saved on this device" : info.keyPlaceholder}
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                />
                <Button
                  variant="secondary"
                  size="icon"
                  icon={showKey ? "x" : "key"}
                  aria-label={showKey ? "Hide key" : "Show key"}
                  aria-pressed={showKey}
                  onClick={() => setShowKey((v) => !v)}
                />
              </div>
            )}
          </Field>
        ) : (
          <Alert tone="info" title="Ollama runs locally">
            Start Ollama with <code className="font-mono">OLLAMA_ORIGINS</code> set to this
            site&apos;s origin so the browser may call it, then pull a vision-capable model.
          </Alert>
        )}

        <Field label="Model" hint={`Default: ${info.defaultModel}`}>
          {(props) => (
            <Input
              {...props}
              spellCheck={false}
              value={settings.models[settings.provider]}
              onChange={(e) => settings.setModel(settings.provider, e.target.value)}
              onBlur={(e) => {
                if (!e.target.value.trim()) settings.setModel(settings.provider, info.defaultModel);
              }}
            />
          )}
        </Field>

        {info.configurableBaseUrl ? (
          <Field label="Ollama base URL" hint="Usually http://localhost:11434">
            {(props) => (
              <Input
                {...props}
                type="url"
                spellCheck={false}
                value={settings.ollamaBaseUrl}
                onChange={(e) => settings.setOllamaBaseUrl(e.target.value)}
              />
            )}
          </Field>
        ) : null}

        {settings.provider === "anthropic" ? (
          <div className="flex flex-col gap-1.5">
            <span className="text-fg text-sm font-medium">Reasoning effort</span>
            <Segmented<Effort>
              label="Reasoning effort"
              value={settings.effort}
              onChange={settings.setEffort}
              options={[
                { value: "low", label: "Low" },
                { value: "medium", label: "Medium" },
                { value: "high", label: "High" },
              ]}
            />
            <p className="text-muted text-xs">
              Higher effort is more thorough but slower and costs more.
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {info.requiresKey ? (
            <Button variant="primary" icon="lock" loading={saving} onClick={() => void onSave()}>
              Save key
            </Button>
          ) : null}
          <Button icon="refresh" loading={testing} onClick={() => void onTest()}>
            Test connection
          </Button>
          <Button
            variant="danger"
            icon="trash"
            onClick={() => void onClear()}
            disabled={settings.storedKeys.length === 0}
          >
            Clear keys
          </Button>
        </div>

        <div aria-live="polite">
          {result ? (
            result.ok ? (
              <Alert tone="info" title={`Connected to ${info.label} (${result.latencyMs} ms)`}>
                Structured output works with {settings.models[settings.provider]}.
              </Alert>
            ) : (
              <Alert tone="error" title={result.title}>
                {result.hint}
              </Alert>
            )
          ) : null}
        </div>

        <div className="border-line flex flex-col gap-2 border-t pt-6">
          <span className="text-fg text-sm font-medium">3D quality</span>
          <Segmented<Quality>
            label="3D quality"
            value={settings.quality}
            onChange={settings.setQuality}
            options={[
              { value: "auto", label: "Auto" },
              { value: "high", label: "High" },
              { value: "low", label: "Low" },
              { value: "off", label: "Off" },
            ]}
          />
          <p className="text-muted text-xs">
            Auto lowers quality when the frame rate drops. Reduced-motion settings pause animation.
          </p>
        </div>

        <div className="border-line flex flex-col gap-2 border-t pt-6">
          <span className="text-fg text-sm font-medium">Units</span>
          <Segmented<UnitSystem>
            label="Measurement units"
            value={settings.units}
            onChange={settings.setUnits}
            options={[
              { value: "imperial", label: "Imperial (lb)" },
              { value: "metric", label: "Metric (kg)" },
            ]}
          />
          <p className="text-muted text-xs">
            How body weight is entered and shown, including on the wallet card. It is always saved
            in metric, so switching never changes your data.
          </p>
        </div>

        <DataSection />
      </div>
    </Drawer>
  );
}
