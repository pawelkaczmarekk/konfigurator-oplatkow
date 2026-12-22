export default function Splash({ hiding }: { hiding: boolean }) {
  return (
    <div className={`splash-screen ${hiding ? 'hiding' : ''} fixed inset-0 z-50 bg-gradient-to-b from-amber-50 to-white flex flex-col items-center justify-center`}>
      <div className="text-center">
        <h1 className="text-4xl md:text-5xl font-bold text-amber-800 tracking-tight">Konfigurator</h1>
        <h2 className="text-3xl md:text-4xl font-light text-amber-600 mt-1 tracking-wide">opłatków</h2>
        <div className="splash-line h-0.5 bg-amber-400 mx-auto mt-6 rounded-full" />
        <p className="splash-subtitle text-sm text-amber-700 mt-4 tracking-widest uppercase">
          Wybierz &bull; Drukuj
        </p>
      </div>
    </div>
  );
}
