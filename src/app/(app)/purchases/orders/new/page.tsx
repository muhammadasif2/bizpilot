import { DocumentForm } from "@/components/purchasing/document-form";
import { documentFormData } from "@/modules/purchasing/form-data";

export default async function NewOrderPage() {
  const { suppliers, products, canPay } = await documentFormData();
  return <DocumentForm mode="order" suppliers={suppliers} products={products} canPay={canPay} />;
}
