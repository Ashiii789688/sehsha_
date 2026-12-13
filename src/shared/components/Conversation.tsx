import type { Message } from "@/shared/backend/types";
import { formatDateTime } from "./Timeline";

interface Props {
  messages: Message[];
  /** Whose screen this is: their own messages are shown on the right. */
  me: Message["from"];
  otherName: string;
}

export function Conversation({ messages, me, otherName }: Props) {
  return (
    <ol className="space-y-2">
      {messages.map((m, i) => (
        <li
          key={i}
          className={`w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
            m.from === me ? "ml-auto bg-espresso text-ivory" : "bg-sand"
          }`}
        >
          <p className="whitespace-pre-wrap break-words">{m.text}</p>
          <p className="mt-1 text-[11px] opacity-70">
            {m.from === me ? "You" : otherName} · {formatDateTime(m.at)}
          </p>
        </li>
      ))}
    </ol>
  );
}
