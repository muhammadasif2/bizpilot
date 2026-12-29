import { pointAtTestDatabase } from "../test-env";

pointAtTestDatabase();
process.env.EMAIL_TRANSPORT = "outbox";
