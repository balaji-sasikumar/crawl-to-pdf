import { UrlForm } from "@/components/UrlForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4 py-16 dark:bg-black">
      <div className="w-full max-w-xl">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            ChatGPT Share Link → PDF
          </h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Paste a public ChatGPT shared conversation link and get a clean, printable PDF —
            formatting, code blocks, tables, and math included.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Generate a PDF</CardTitle>
            <CardDescription>
              Works with links like{" "}
              <code className="rounded bg-zinc-100 px-1 py-0.5 text-xs dark:bg-zinc-800">
                https://chatgpt.com/share/xxxxxxxx
              </code>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <UrlForm />
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-xs text-zinc-500 dark:text-zinc-500">
          Only public ChatGPT share links are supported. The conversation must be shared publicly by its owner.
        </p>
      </div>
    </div>
  );
}
