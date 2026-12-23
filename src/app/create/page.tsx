import type { Metadata } from "next";
import { CreateListingForm } from "@/components/CreateListingForm";

export const metadata: Metadata = {
  title: "Create Listing | Marketplace",
  description: "Publish a new item for sale with a photo, category, price, and seller contact.",
};

export default function CreateListingPage() {
  return <CreateListingForm />;
}
