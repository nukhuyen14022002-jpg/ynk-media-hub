import MoodThemePicker from "@/components/MoodThemePicker";

export function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main
      className="relative grid min-h-screen place-items-center p-4"
      style={{ backgroundColor: "var(--bg-main)", color: "var(--text-main)" }}
    >
      <div className="fixed top-5 right-5 z-40">
        <MoodThemePicker />
      </div>
      <div className="card w-full max-w-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/mark.png"
          alt="YNK Media Hub – Kiến tạo nội dung, dẫn lối thành công"
          className="mx-auto mb-2 size-20 object-contain drop-shadow-[0_0_18px_rgba(236,72,153,0.4)]"
        />
        <p className="mb-4 text-center text-xs font-semibold tracking-[0.25em] uppercase text-muted">
          YNK MEDIA HUB
        </p>
        <h1 className="mb-3 text-lg font-semibold">{title}</h1>
        {children}
      </div>
    </main>
  );
}
