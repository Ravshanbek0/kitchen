export default function LoadingState({ label = "Yuklanmoqda..." }) {
  return <div className="container inner-page empty-state"><span className="spinner" aria-hidden="true"/><p>{label}</p></div>;
}
