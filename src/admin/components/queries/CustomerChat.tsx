import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { replyNotice } from "@/admin/format";
import { backend } from "@/shared/backend";
import { Conversation } from "@/shared/components/Conversation";
import { outlineButton } from "@/shared/components/form";
import { ReplyForm } from "@/shared/components/ReplyForm";
import { whatsappLink } from "@/shared/lib/whatsapp";

interface Props {
  name: string;
  phone: string;
  /** What the conversation is about, e.g. "Order #1001". */
  about: string;
}

/** Talk to a customer from the order or custom request it is about. */
export function CustomerChat({ name, phone, about }: Props) {
  const [open, setOpen] = useState(false);
  const queries = useQuery({ queryKey: ["queries"], queryFn: () => backend.listQueries() });
  const related = queries.data?.filter((x) => x.phone === phone && x.about === about) ?? [];
  // Only a conversation the shop started is safe to write order details into: its number was
  // sent to this phone. Anyone who knows the phone number can start one from the website.
  const q = related.find((x) => x.messages[0]?.from === "shop");
  const fromWebsite = related.filter((x) => x.messages[0]?.from !== "shop");

  const send = (text: string) =>
    q ? backend.replyAsShop(q.id, text) : backend.messageCustomer({ name, phone, about, text });

  return (
    <div className="space-y-3">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className={outlineButton}>
        {q ? `Messages (${q.messages.length})` : "Message customer"}
        {q?.status === "open" && <span className="ml-2 text-gold">● waiting for reply</span>}
      </button>
      {fromWebsite.length > 0 && (
        <Link to="/admin/queries" className="block text-sm underline">
          Also asked from the website: {fromWebsite.map((x) => `#${x.query_no}`).join(", ")}
        </Link>
      )}
      {open && (
        <>
          {q && (
            <>
              <Conversation messages={q.messages} me="shop" otherName={name} />
              <a
                href={whatsappLink(phone, replyNotice(q.query_no))}
                target="_blank"
                rel="noreferrer"
                className="block text-sm underline"
              >
                Tell them on WhatsApp (question #{q.query_no})
              </a>
            </>
          )}
          <ReplyForm onSend={send} />
        </>
      )}
    </div>
  );
}
