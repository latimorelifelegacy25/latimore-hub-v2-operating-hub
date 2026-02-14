export default function BusinessCard({ data }) {
  return (
    <div style={{ padding: 16, border: "1px solid #ddd", borderRadius: 16 }}>
      <h1 style={{ margin: 0 }}>{data.name}</h1>
      <p style={{ margin: "6px 0" }}>{data.title}</p>
      <p style={{ margin: "6px 0" }}>{data.company}</p>

      <p style={{ margin: "10px 0" }}>
        <a href={"tel:" + data.phone}>{data.phoneDisplay}</a>
      </p>

      <p style={{ margin: "10px 0" }}>
        <a href={"mailto:" + data.email}>{data.email}</a>
      </p>

      <p style={{ margin: "10px 0" }}>
        <a href={data.website} target="_blank" rel="noreferrer">{data.website}</a>
      </p>

      <p style={{ margin: "10px 0" }}>{data.location}</p>
    </div>
  );
}
