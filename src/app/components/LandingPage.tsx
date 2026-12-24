"use client";

type LandingPageProps = {
  onLogin: (event: React.FormEvent<HTMLFormElement>) => void;
  loginEmail: string;
  setLoginEmail: (value: string) => void;
  loginPassword: string;
  setLoginPassword: (value: string) => void;
  authMessage: string;
  isSigningIn: boolean;
};

const features = [
  { number: "01", title: "Digital patient records", text: "Keep patient cases, clinical notes and visit history organised in one secure workspace." },
  { number: "02", title: "Structured measurements", text: "Record key prosthetic measurements consistently and compare values across visits." },
  { number: "03", title: "3D scan library", text: "Upload, organise and review scan files alongside the relevant patient case." },
  { number: "04", title: "Product discovery", text: "Explore and compare listed prosthetic components from suppliers in one catalogue." },
];

const steps = [
  ["01", "Create a case", "Start a patient record and keep the essential case details together."],
  ["02", "Capture and measure", "Add scan files and enter measurements as part of your clinic workflow."],
  ["03", "Review and compare", "Compare measurements, record clinician notes and follow progress over visits."],
  ["04", "Keep the record", "Generate a clear report of saved case information for your clinic records."],
];

export default function LandingPage({
  onLogin, loginEmail, setLoginEmail, loginPassword, setLoginPassword,
  authMessage, isSigningIn,
}: LandingPageProps) {
  return (
    <main className="min-h-screen overflow-hidden bg-[#eeeae1] text-[#172c2e]">
      <header className="sticky top-0 z-40 border-b border-[#172c2e]/10 bg-[#f5f2eb]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <a href="#top" className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#102b30] text-sm font-bold tracking-wide text-[#f5f2eb]">PS</span>
            <span><strong className="block text-lg leading-tight">ProsthoScan</strong><span className="text-[10px] tracking-[.22em] text-[#607477]">AI CLINIC PLATFORM</span></span>
          </a>
          <nav className="hidden items-center gap-7 text-sm text-[#536467] md:flex">
            <a href="#platform" className="hover:text-[#176b72]">Platform</a>
            <a href="#workflow" className="hover:text-[#176b72]">Workflow</a>
            <a href="#features" className="hover:text-[#176b72]">Features</a>
          </nav>
          <a href="#clinic-login" className="rounded-full bg-[#173f45] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#22636a]">Clinic sign in ↗</a>
        </div>
      </header>

      <section id="top" className="relative mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-16 sm:px-8 md:grid-cols-[1.05fr_.95fr] md:items-center md:pb-28 md:pt-24">
        <div className="relative z-10">
          <p className="mb-6 font-mono text-xs tracking-[.24em] text-[#28767b]">A CLEARER WAY TO MANAGE PROSTHETIC CARE</p>
          <h1 className="max-w-3xl font-serif text-5xl leading-[1.04] tracking-[-.04em] sm:text-6xl lg:text-7xl">Better organised care, <em className="font-normal text-[#c98770]">from scan to review.</em></h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-[#647477]">A digital workspace for prosthetic clinics to organise patient cases, manage measurements, review 3D scans and discover prosthetic components.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <a href="#clinic-login" className="rounded-full bg-[#173f45] px-7 py-4 text-sm font-semibold text-white shadow-lg shadow-[#173f45]/10 transition hover:-translate-y-0.5 hover:bg-[#22636a]">Enter clinic workspace ↗</a>
            <a href="#platform" className="rounded-full border border-[#173f45]/25 px-7 py-4 text-sm font-semibold text-[#173f45] hover:bg-white/50">Explore the platform</a>
          </div>
          <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-[#172c2e]/15 pt-6 text-xs font-mono uppercase tracking-wider text-[#718184]">
            <span>Patient records</span><span>3D scan review</span><span>Measurement tracking</span>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-[#d7a18d]/25 blur-3xl" />
          <div className="relative rounded-[2rem] bg-[#143b40] p-5 text-[#f5f2eb] shadow-2xl shadow-[#16383b]/20 sm:p-7">
            <div className="flex items-center justify-between border-b border-white/15 pb-5">
              <div><p className="font-mono text-[10px] tracking-[.2em] text-[#a9c4c1]">CLINIC OVERVIEW</p><h2 className="mt-1 font-serif text-2xl">Your workspace</h2></div>
              <span className="rounded-full border border-[#9fc8c4]/30 px-3 py-1 text-[10px] tracking-wider text-[#b9d5d1]">PRODUCT PREVIEW</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                ["Patient cases", "Organised"],
                ["Measurements", "Track changes"],
                ["Scan library", "Review files"],
                ["Product catalogue", "Compare options"],
              ].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[.07] p-4"><p className="text-xs text-[#aac2c0]">{label}</p><p className="mt-3 font-serif text-xl">{value}</p><div className="mt-4 h-1 rounded-full bg-white/10"><div className="h-1 w-2/3 rounded-full bg-[#d99e88]" /></div></div>)}
            </div>
            <div className="mt-4 rounded-2xl bg-[#eeeae1] p-5 text-[#17383c]">
              <div className="flex items-center justify-between"><p className="font-serif text-xl">Case workflow</p><span className="text-xs text-[#648084]">01 — 04</span></div>
              <div className="mt-5 flex items-center gap-2">{["Case", "Scan", "Measure", "Review"].map((x, i) => <div key={x} className="min-w-0 flex-1"><div className={`h-1.5 rounded-full ${i < 3 ? "bg-[#27777b]" : "bg-[#d7a18d]"}`} /><p className="mt-2 truncate text-[10px] text-[#607477]">{x}</p></div>)}</div>
            </div>
            <p className="mt-5 text-center text-[10px] tracking-[.16em] text-[#a9c4c1]">ONE CONNECTED CLINIC WORKSPACE</p>
          </div>
          <div className="absolute -bottom-5 -left-5 hidden rounded-2xl bg-[#dba28d] px-5 py-4 text-[#17383c] shadow-xl sm:block"><p className="font-mono text-[10px] tracking-widest">DESIGNED FOR</p><p className="mt-1 font-serif text-xl">Prosthetic clinics</p></div>
        </div>
      </section>

      <section id="platform" className="bg-[#173f45] py-20 text-[#f5f2eb] sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 md:grid-cols-[.8fr_1.2fr]">
          <div><p className="font-mono text-xs tracking-[.24em] text-[#d7a18d]">01 / THE PLATFORM</p><h2 className="mt-6 font-serif text-4xl leading-tight sm:text-5xl">One place for the details that move care forward.</h2></div>
          <div><p className="max-w-2xl text-lg leading-8 text-[#c2d0cd]">ProsthoScan AI brings everyday clinic workflows into a single digital environment. Keep case information connected as you capture measurements, review scans and document follow-ups.</p><div className="mt-9 grid grid-cols-2 gap-4">{[["Connected records","Keep case details and visit history together."],["Consistent workflow","Move from intake to review with clearer steps."],["Visual review","Keep scan files close to the case they belong to."],["Documented decisions","Record clinician comments and progress over time."]].map(([a,b])=><div key={a} className="border-t border-white/20 pt-4"><h3 className="font-serif text-xl">{a}</h3><p className="mt-2 text-sm leading-6 text-[#b8cac7]">{b}</p></div>)}</div></div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="font-mono text-xs tracking-[.24em] text-[#28767b]">02 / WHAT YOU CAN DO</p><h2 className="mt-5 max-w-2xl font-serif text-4xl leading-tight sm:text-5xl">The clinic essentials, thoughtfully connected.</h2></div><p className="max-w-sm text-[#647477] leading-7">Practical tools for organising information and supporting clinician-led prosthetic workflows.</p></div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{features.map((f)=><article key={f.number} className="rounded-[1.6rem] border border-[#173f45]/10 bg-[#f7f5ef] p-6 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-[#173f45]/5"><p className="font-mono text-sm text-[#28767b]">{f.number}</p><div className="my-8 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#dce7e3] text-xl text-[#17636b]">{["▤","⌁","◇","＋"][Number(f.number)-1]}</div><h3 className="font-serif text-2xl">{f.title}</h3><p className="mt-3 text-sm leading-6 text-[#68787a]">{f.text}</p></article>)}</div>
      </section>

      <section id="workflow" className="bg-[#e3ded2] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8"><p className="font-mono text-xs tracking-[.24em] text-[#28767b]">03 / A SIMPLE WORKFLOW</p><h2 className="mt-5 max-w-2xl font-serif text-4xl leading-tight sm:text-5xl">From a new case to a documented review.</h2><div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{steps.map(([n,t,d])=><article key={n} className="min-h-56 rounded-[1.6rem] bg-[#f4f1e9] p-6 sm:p-7"><p className="font-mono text-sm text-[#28767b]">{n}</p><h3 className="mt-8 font-serif text-2xl">{t}</h3><p className="mt-3 text-sm leading-6 text-[#68787a]">{d}</p></article>)}</div></div>
      </section>

      <section className="bg-[#122d32] py-20 text-[#f5f2eb] sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 md:grid-cols-[1fr_1fr] md:items-center"><div><p className="font-mono text-xs tracking-[.24em] text-[#d7a18d]">04 / BUILT AROUND YOUR TEAM</p><h2 className="mt-6 font-serif text-4xl leading-tight sm:text-5xl">Make every case easier to follow.</h2></div><div><p className="text-lg leading-8 text-[#c2d0cd]">Keep patient information, measurements, scan metadata and clinician reviews connected. ProsthoScan AI is a workflow and documentation platform—it supports clinical teams without replacing professional judgement or prescribing treatment.</p><a href="#clinic-login" className="mt-8 inline-flex rounded-full bg-[#eeeae1] px-7 py-4 font-semibold text-[#173f45] transition hover:bg-white">Open your workspace ↗</a></div></div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-28"><div className="rounded-[2rem] bg-[#d9a18b] px-7 py-12 text-[#17383c] sm:px-12 sm:py-16"><p className="font-mono text-xs tracking-[.24em]">A PRACTICAL DIGITAL WORKSPACE</p><h2 className="mt-6 max-w-3xl font-serif text-4xl leading-tight sm:text-6xl">Bring your prosthetic clinic workflow together.</h2><p className="mt-6 max-w-xl text-base leading-7 text-[#35575a]">Sign in to manage cases, record measurements, review scans and explore the component catalogue.</p><a href="#clinic-login" className="mt-8 inline-flex rounded-full bg-[#173f45] px-7 py-4 text-sm font-semibold text-white hover:bg-[#22636a]">Clinic sign in ↗</a></div></section>

      <section id="clinic-login" className="bg-[#eeeae1] px-5 py-20 sm:px-8">
        <div className="mx-auto grid max-w-7xl gap-12 md:grid-cols-[1fr_.8fr] md:items-center">
          <div><p className="font-mono text-xs tracking-[.24em] text-[#28767b]">CLINIC ACCESS</p><h2 className="mt-5 font-serif text-4xl leading-tight sm:text-5xl">Welcome to your workspace.</h2><p className="mt-5 max-w-lg leading-7 text-[#647477]">Use your registered clinic account to access patient records, measurements, scan reviews and reports.</p><p className="mt-8 text-xs leading-5 text-[#819092]">Prototype environment. Use fictional patient data only. Clinical decisions remain the responsibility of qualified professionals.</p></div>
          <form onSubmit={onLogin} className="rounded-[1.8rem] border border-[#173f45]/10 bg-[#f8f6f0] p-7 shadow-xl shadow-[#173f45]/5 sm:p-9">
            <div className="mb-7 flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#173f45] font-bold text-white">PS</span><div><h3 className="font-serif text-2xl">Clinic sign in</h3><p className="text-xs text-[#718184]">PROSTHOSCAN AI</p></div></div>
            <label className="block text-sm font-semibold text-[#29484b]">Email address<input type="email" autoComplete="email" required value={loginEmail} onChange={(e)=>setLoginEmail(e.target.value)} placeholder="clinic@example.com" className="mt-2 w-full rounded-xl border border-[#173f45]/15 bg-white px-4 py-3 outline-none focus:border-[#28767b]" /></label>
            <label className="mt-4 block text-sm font-semibold text-[#29484b]">Password<input type="password" autoComplete="current-password" required value={loginPassword} onChange={(e)=>setLoginPassword(e.target.value)} placeholder="Enter your password" className="mt-2 w-full rounded-xl border border-[#173f45]/15 bg-white px-4 py-3 outline-none focus:border-[#28767b]" /></label>
            {authMessage && <p role="alert" className="mt-4 whitespace-pre-wrap rounded-xl bg-red-50 p-3 text-sm text-red-700">{authMessage}</p>}
            <button type="submit" disabled={isSigningIn} className="mt-6 w-full rounded-full bg-[#173f45] px-5 py-4 font-semibold text-white transition hover:bg-[#22636a] disabled:opacity-60">{isSigningIn ? "Signing in..." : "Sign in to clinic workspace ↗"}</button>
          </form>
        </div>
      </section>
      <footer className="border-t border-[#173f45]/10 bg-[#f5f2eb] px-5 py-7 text-sm text-[#718184] sm:px-8"><div className="mx-auto flex max-w-7xl flex-col justify-between gap-2 sm:flex-row"><span><strong className="text-[#173f45]">ProsthoScan AI</strong> · Prosthetic clinic workspace</span><span>Prototype demonstration · Fictional data only</span></div></footer>
    </main>
  );
}
