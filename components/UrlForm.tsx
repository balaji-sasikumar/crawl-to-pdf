"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loading } from "@/components/Loading";
import { AlertCircle } from "lucide-react";

const SHARE_URL_PATTERN = /^https:\/\/(chatgpt\.com|chat\.openai\.com)\/share\/[a-zA-Z0-9-]{8,}\/?$/;

function extractFilename(contentDisposition: string | null): string {
  const match = contentDisposition?.match(/filename="([^"]+)"/);
  return match ? match[1] : "chatgpt-conversation.pdf";
}

export function UrlForm() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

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
    } catch {
      setError("Could not reach the server. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="share-url">ChatGPT share link</Label>
        <Input
          id="share-url"
          type="url"
          inputMode="url"
          placeholder="https://chatgpt.com/share/xxxxxxxx"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          disabled={loading}
          required
        />
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Couldn&apos;t generate PDF</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex items-center gap-4">
        <Button type="submit" disabled={loading}>
          {loading ? "Generating..." : "Generate PDF"}
        </Button>
        {loading && <Loading message="Crawling conversation and building your PDF — this can take up to a minute." />}
      </div>
    </form>
  );
}
