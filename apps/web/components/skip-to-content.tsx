'use client';
export function SkipToContent() {
  return (
    <button
      type="button"
      className="skip"
      onClick={() => {
        const main = document.getElementById('contenido');
        main?.focus({ preventScroll: true });
        main?.scrollIntoView();
      }}
    >
      Saltar al contenido
    </button>
  );
}
