/** OpenStreetMap's license asks for this credit wherever its data shows. */
export function OsmCredit() {
  return (
    <p className="pt-1 text-center text-[0.6875rem] text-muted">
      Shop data ©{" "}
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">
        OpenStreetMap contributors
      </a>
    </p>
  );
}
