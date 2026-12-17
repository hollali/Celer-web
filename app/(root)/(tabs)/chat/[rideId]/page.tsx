"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import { ArrowLeft, Send } from "lucide-react";
import { fetchAPI } from "@/lib/fetch";
import { useToast } from "@/components/ui/toast";
import type { Message, Ride } from "@/types/type";

function dayLabel(dateString: string): string {
  const date = new Date(dateString);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}

export default function ChatThreadPage() {
  const params = useParams<{ rideId: string }>();
  const rideId = Number(params?.rideId);
  const router = useRouter();
  const { user } = useUser();
  const { showToast } = useToast();

  const [messages, setMessages] = useState<Message[]>([]);
  const [ride, setRide] = useState<Ride | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const email = user?.primaryEmailAddress?.emailAddress;

  const loadMessages = useCallback(async () => {
    const data = await fetchAPI<{ data: Message[] }>(
      `/api/messages?ride_id=${rideId}`
    );
    setMessages(data.data);
    return data.data;
  }, [rideId]);

  useEffect(() => {
    if (!rideId) return;

    let cancelled = false;

    (async () => {
      try {
        await loadMessages();
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load messages");
        }
      }

      if (email) {
        try {
          const rideData = await fetchAPI<{ data: Ride | null }>(
            `/api/ride?ride_id=${rideId}&user_email=${encodeURIComponent(email)}`
          );
          if (!cancelled) setRide(rideData.data);
        } catch {
          // Driver details are nice-to-have; the chat still works without them.
        }
      }

      if (!cancelled) setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [rideId, email, loadMessages]);

  /* Poll for new messages while the tab is visible. */
  useEffect(() => {
    if (!rideId) return;

    const interval = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      loadMessages().catch(() => {
        // Keep the existing messages if a poll fails.
      });
    }, 8000);

    return () => clearInterval(interval);
  }, [rideId, loadMessages]);

  useEffect(() => {
    if (stickToBottom.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;

    const content = text.trim();
    setSending(true);
    setError("");

    try {
      const data = await fetchAPI<{ data: Message }>("/api/messages", {
        method: "POST",
        body: JSON.stringify({
          ride_id: rideId,
          sender_type: "user",
          sender_name: user?.fullName || "Rider",
          message: content,
        }),
      });
      stickToBottom.current = true;
      setMessages((prev) => [...prev, data.data]);
      setText("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not send message";
      setError(message);
      showToast(message, "error");
    } finally {
      setSending(false);
    }
  };

  const driverName = ride?.driver
    ? `${ride.driver.first_name} ${ride.driver.last_name}`
    : "Your driver";

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-general-100 bg-white p-4 dark:bg-general-600">
        <button
          onClick={() => router.back()}
          className="rounded-full p-2 hover:bg-general-500 dark:hover:bg-general-700"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5 text-secondary-900" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate font-JakartaSemiBold text-secondary-900">{driverName}</h1>
          <p className="font-Jakarta text-xs text-secondary-500">Ride #{rideId}</p>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={() => {
          const el = scrollRef.current;
          if (!el) return;
          stickToBottom.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        }}
        className="flex-1 space-y-3 overflow-y-auto p-4"
      >
        {loading ? (
          <div className="flex justify-center py-12" role="status" aria-label="Loading messages">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
          </div>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center">
            <p className="font-JakartaSemiBold text-secondary-900">No messages yet</p>
            <p className="mt-1 font-Jakarta text-sm text-secondary-500">
              Say hello to {driverName} and confirm your pickup point.
            </p>
          </div>
        ) : (
          messages.map((message, index) => {
            const mine = message.sender_type === "user";
            const showDay =
              index === 0 ||
              new Date(message.created_at).toDateString() !==
                new Date(messages[index - 1].created_at).toDateString();

            return (
              <div key={message.id}>
                {showDay && (
                  <p className="my-3 text-center font-Jakarta text-[11px] text-general-200">
                    {dayLabel(message.created_at)}
                  </p>
                )}
                <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                      mine
                        ? "rounded-br-sm bg-primary-500 text-white"
                        : "rounded-bl-sm border border-general-100 bg-white text-secondary-900 dark:bg-general-600"
                    }`}
                  >
                    {!mine && (
                      <p className="mb-0.5 font-JakartaSemiBold text-xs text-primary-500">
                        {message.sender_name}
                      </p>
                    )}
                    <p className="break-words font-Jakarta text-sm">{message.text}</p>
                    <p
                      className={`mt-1 font-Jakarta text-[10px] ${
                        mine ? "text-white/70" : "text-general-200"
                      }`}
                    >
                      {new Date(message.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="border-t border-general-100 bg-white p-3 safe-bottom dark:bg-general-600 md:pb-3"
      >
        {error && (
          <p className="mb-2 rounded-xl bg-danger-100 px-3 py-2 font-Jakarta text-xs text-danger-600">
            {error}
          </p>
        )}
        <div className="flex items-center gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message..."
            aria-label="Message"
            className="flex-1 rounded-full border border-general-100 bg-general-500 px-4 py-2.5 font-Jakarta text-sm text-secondary-900 outline-none focus:border-primary-500 dark:bg-general-700"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-500 text-white disabled:opacity-50"
            aria-label="Send message"
          >
            <Send className="h-5 w-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
