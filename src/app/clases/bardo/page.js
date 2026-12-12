import ClassGuide from "@/components/ClassGuide";
import bardo from "@/data/clases/bardo.json";

export const metadata = {
  title: "Bardo",
  description: "Guía de la clase Bardo de D&D 2024 en español: rasgos, magia, tabla de progresión y subclase.",
};

export default function BardoPage() {
  return <ClassGuide data={bardo} />;
}
