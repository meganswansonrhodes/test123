import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-start justify-center py-24 px-8 sm:px-16 bg-white dark:bg-black gap-8">
        <div className="flex flex-col gap-4">
          <span className="text-xs tracking-widest uppercase opacity-60">MSR</span>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-black dark:text-zinc-50">
            Competitor Content Research
          </h1>
          <p className="max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-400">
            A 10×10 workspace for analyzing competitors on Instagram. Enter 10
            competitors, their top 10 posts each, and get hook patterns, theme
            frequency, format mix, and a gap analysis against your pillars — so
            you can pull inspiration without losing your voice.
          </p>
        </div>
        <Link
          href="/research"
          className="inline-flex h-11 items-center justify-center rounded-full bg-foreground px-6 text-background hover:bg-[#383838] dark:hover:bg-[#ccc] transition-colors"
        >
          Open workspace
        </Link>
        <p className="text-xs opacity-60 max-w-xl">
          Data entry is manual (you scroll Instagram as yourself — no scraping,
          no logins, no ToS violations). Everything lives locally in your
          browser.
        </p>
      </main>
    </div>
  );
}
