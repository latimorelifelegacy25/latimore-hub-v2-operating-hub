import { businessCard } from "./data/businessCard";
import BusinessCard from "./components/BusinessCard";

export default function App() {
  return <BusinessCard data={businessCard} />;
}
