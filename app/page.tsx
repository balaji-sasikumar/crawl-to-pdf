import Link from "next/link";
import {
  Code2,
  FileText,
  Image as ImageIcon,
  Link2,
  Lock,
  Sigma,
  Table2,
} from "lucide-react";
import { UrlForm } from "@/components/UrlForm";
import { ThemeToggle } from "@/components/ThemeToggle";

const features = [
  { icon: Code2, label: "Code blocks" },
  { icon: Table2, label: "Tables" },
  { icon: Sigma, label: "LaTeX math" },
  { icon: ImageIcon, label: "Images" },
];

export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      {/* Background decoration */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black_30%,transparent_75%)]" />
        <div className="absolute top-[-12rem] left-1/2 h-[26rem] w-[42rem] max-w-full -translate-x-1/2 rounded-full bg-primary/15 blur-3xl dark:bg-primary/20" />
        <div className="absolute right-[8%] bottom-[-10rem] h-[18rem] w-[18rem] rounded-full bg-fuchsia-500/10 blur-3xl" />
      </div>

      {/* Header */}
      <header className="animate-fade-in flex items-center justify-between px-6 py-5 sm:px-10">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-semibold tracking-tight"
        >
          <span className="from-primary flex size-8 items-center justify-center rounded-lg bg-gradient-to-br to-fuchsia-500 text-white shadow-sm">
            <FileText className="size-4" />
          </span>
          <span>
            Crawl<span className="text-muted-foreground">to</span>PDF
          </span>
        </Link>
        <ThemeToggle />
      </header>

      {/* Hero */}
      <main className="flex flex-1 flex-col items-center justify-center px-4 pt-6 pb-16 sm:pt-10">
        <div className="w-full max-w-xl">
          <div className="mb-8 text-center">
            <div
              className="animate-fade-up mb-5 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 py-1 pr-3 pl-1.5 text-xs font-medium text-accent-foreground shadow-sm"
              style={{ animationDelay: "0ms" }}
            >
              <span className="bg-primary/15 text-primary flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold">
                Free
              </span>
              No sign-up required · Instant download
            </div>

            <h1
              className="animate-fade-up text-4xl font-bold tracking-tight text-balance sm:text-5xl"
              style={{ animationDelay: "80ms" }}
            >
              Turn ChatGPT chats into a{" "}
              <span className="text-gradient">beautiful PDF</span>
            </h1>

            <p
              className="animate-fade-up mx-auto mt-4 max-w-md text-base text-pretty text-muted-foreground"
              style={{ animationDelay: "160ms" }}
            >
              Paste a public share link and download a clean, print-ready
              document — formatting fully preserved.
            </p>

            <ul
              className="animate-fade-up mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground"
              style={{ animationDelay: "220ms" }}
            >
              {features.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-1.5">
                  <Icon className="text-primary size-3.5" />
                  {label}
                </li>
              ))}
            </ul>
          </div>

          {/* Form card */}
          <div
            className="animate-fade-up rounded-2xl bg-card/70 p-1.5 shadow-2xl shadow-primary/10 ring-1 ring-foreground/10 backdrop-blur-xl"
            style={{ animationDelay: "300ms" }}
          >
            <UrlForm />
          </div>

          <p
            className="animate-fade-up mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground"
            style={{ animationDelay: "380ms" }}
          >
            <Lock className="size-3 shrink-0" />
            Only public share links are supported — the conversation must be
            shared publicly by its owner.
          </p>
        </div>
      </main>

      <footer className="animate-fade-in px-6 pb-6 text-center text-xs text-muted-foreground/70">
        <span className="inline-flex items-center gap-1.5">
          <Link2 className="size-3" />
          Works with chatgpt.com/share links
        </span>
      </footer>
    </div>
  );
}
