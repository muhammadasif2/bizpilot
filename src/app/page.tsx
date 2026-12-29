import { redirect } from "next/navigation";
import { getUser } from "@/lib/context";

export default async function Home() {
  redirect((await getUser()) ? "/dashboard" : "/login");
}
