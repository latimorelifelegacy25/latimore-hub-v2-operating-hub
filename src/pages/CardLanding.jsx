import { useNavigate, useSearchParams } from "react-router-dom";
import { businessCard } from "../data/businessCard";
import BusinessCard from "../components/BusinessCard";

export default function CardLanding() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const src = params.get("src") || "card";

  function onSaveContact() {
    setTimeout(() => navigate(`/hub?src=${encodeURIComponent(src)}`), 800);
  }

  return (
    <div style={{ padding: 16, maxWidth: 560, margin: "0 auto" }}>
      <BusinessCard data={businessCard} />

      <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
        <a
          href="/jackson-latimore.vcf"
          download
          onClick={onSaveContact}
          style={{ padding: 12, border: "1px solid #ddd", borderRadius: 12, textAlign: "center" }}
        >
          Save Contact
        </a>

        <button
          onClick={() => navigate(`/hub?src=${encodeURIComponent(src)}`)}
          style={{ padding: 12, border: "1px solid #ddd", borderRadius: 12 }}
        >
          Continue to Hub
        </button>
      </div>
    </div>
  );
}
