"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  CheckCircle2,
  ClipboardPaste,
  FileDown,
  Link2,
  LoaderCircle,
} from "lucide-react";

const SHARE_URL_PATTERN =
  /^https:\/\/(chatgpt\.com|chat\.openai\.com)\/share\/[a-zA-Z0-9-]{8,}\/?$/;

function extractFilename(contentDisposition: string | null): string {
  const match = contentDisposition?.match(/filename="([^"]+)"/);
  return match ? match[1] : "chatgpt-conversation.pdf";
}

export function UrlForm() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  function handleInputChange(value: string) {
    setUrl(value);
    setError(null);
    if (success) setSuccess(false);
  }

  async function handlePaste() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) handleInputChange(text.trim());
    } catch {}
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    const trimmedUrl = url.trim();
    if (!SHARE_URL_PATTERN.test(trimmedUrl)) {
      setError("Please enter a valid ChatGPT share link, e.g. https://chatgpt.com/share/xxxxxxxx");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmedUrl }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error ?? `Something went wrong (status ${response.status}).`);
        return;
      }

      const blob = await response.blob();
      const filename = extractFilename(response.headers.get("Content-Disposition"));
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      setSuccess(true);
    } catch {
      setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-col gap-2">
        <label htmlFor="share-url" className="text-sm font-medium">
          ChatGPT share link
        </label>
        <div className="relative flex items-center">
          <Link2 className="text-muted-foreground pointer-events-none absolute left-3.5 size-4" />
          <Input
            id="share-url"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://chatgpt.com/share/xxxxxxxx"
            value={url}
            onChange={(event) => handleInputChange(event.target.value)}
            disabled={loading}
            required
            className="h-11 rounded-xl pr-10 pl-10 font-mono text-sm shadow-sm"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handlePaste}
            disabled={loading}
            aria-label="Paste from clipboard"
            className="text-muted-foreground hover:text-foreground absolute right-2 rounded-lg"
          >
            <ClipboardPaste />
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive" className="animate-fade-up rounded-xl">
          <LoaderCircle className="animate-spin" />
          <AlertTitle>Couldn&apos;t generate PDF</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {success && (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-up flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm font-medium text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          PDF downloaded — check your browser&apos;s downloads folder.
        </div>
      )}

      <Button
        type="submit"
        disabled={loading}
        className="h-11 w-full gap-2 rounded-xl bg-gradient-to-r from-primary to-fuchsia-600 text-[0.95rem] font-semibold shadow-lg shadow-primary/25 transition-all hover:brightness-110 hover:shadow-xl hover:shadow-primary/30 active:scale-[0.99] dark:to-fuchsia-500"
      >
        {loading ? (
          <>
            <LoaderCircle className="animate-spin" data-icon="inline-start" />
            Generating…
          </>
        ) : (
          <>
            <FileDown data-icon="inline-start" />
            Generate PDF
          </>
        )}
      </Button>

      {loading && (
        <p
          role="status"
          aria-live="polite"
          className="animate-fade-in text-center text-xs text-muted-foreground"
        >
          Crawling the conversation and building your PDF — this can take up to a minute.
        </p>
      )}
    </form>
  );
}
