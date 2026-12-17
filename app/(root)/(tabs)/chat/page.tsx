"use client";

import { useEffect, useState } from "react";
import { useUser } from "@clerk/nextjs";
import Link from "next/link";
import Image from "next/image";
import { MessageSquare, Search, ChevronRight } from "lucide-react";
import { fetchAPI } from "@/lib/fetch";

interface Conversation {
  conversation_id: number;
  ride_id: number | null;
  driver_id: number | null;
  first_name: string | null;
  last_name: string | null;
  profile_image_url: string | null;
  last_message: string | null;
  last_message_at: string | null;
  user_unread: number;
}

function timeAgo(dateString: string | null): string {
  if (!dateString) return "";
  const diff = Date.now() - new Date(dateString).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default function ChatPage() {
  const { user } = useUser();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const email = user?.primaryEmailAddress?.emailAddress;
    if (!email) return;

    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const data = await fetchAPI<{ data: Conversation[] }>(
          `/api/messages?user_email=${encodeURIComponent(email)}`
        );
        if (!cancelled) {
          setConversations(data.data);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load chats");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, reloadKey]);

  const filtered = conversations.filter((conversation) =>
    `${conversation.first_name ?? ""} ${conversation.last_name ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="max-w-2xl mx-auto p-4 md:p-8">
      <h1 className="font-JakartaBold text-2xl text-secondary-900 mb-6">
        Messages
      </h1>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-general-200" />
        <input
          type="text"
          placeholder="Search conversations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full rounded-full border border-general-100 bg-white dark:bg-general-600 pl-10 pr-4 py-2.5 font-Jakarta text-sm outline-none focus:border-primary-500"
        />
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-3 rounded-xl bg-danger-100 px-3 py-2">
          <p className="flex-1 font-Jakarta text-sm text-danger-600">{error}</p>
          <button
            onClick={() => setReloadKey((key) => key + 1)}
            className="rounded-full bg-white/60 px-3 py-1 font-JakartaSemiBold text-xs text-danger-600"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12">
          <MessageSquare className="h-12 w-12 text-general-200 mx-auto mb-4" />
          <p className="font-JakartaSemiBold text-secondary-900">No conversations yet</p>
          <p className="font-Jakarta text-sm text-secondary-500 mt-1">
            Book a ride to start chatting with your driver.
          </p>
        </div>
      ) : (
        <div className="space-y-1">
          {filtered.map((conversation) => {
            const name = `${conversation.first_name ?? "Driver"} ${
              conversation.last_name ?? ""
            }`.trim();
            const content = (
              <>
                {conversation.profile_image_url ? (
                  <Image
                    src={conversation.profile_image_url}
                    alt={name}
                    width={52}
                    height={52}
                    className="rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-primary-100 font-JakartaBold text-primary-500">
                    {name.charAt(0)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <h3 className="font-JakartaSemiBold text-secondary-900 truncate">
                      {name}
                    </h3>
                    <span className="font-Jakarta text-xs text-general-200 shrink-0">
                      {timeAgo(conversation.last_message_at)}
                    </span>
                  </div>
                  <p className="font-Jakarta text-sm text-secondary-500 truncate mt-0.5">
                    {conversation.last_message || "Tap to message your driver"}
                  </p>
                </div>
                {conversation.user_unread > 0 && (
                  <div className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary-500 px-1.5">
                    <span className="font-JakartaBold text-[10px] text-white">
                      {conversation.user_unread > 9 ? "9+" : conversation.user_unread}
                    </span>
                  </div>
                )}
                <ChevronRight className="h-5 w-5 shrink-0 text-general-200" />
              </>
            );

            return conversation.ride_id ? (
              <Link
                key={conversation.conversation_id}
                href={`/chat/${conversation.ride_id}`}
                className="flex items-center gap-4 rounded-xl p-3 hover:bg-white dark:hover:bg-general-600 transition-colors"
              >
                {content}
              </Link>
            ) : (
              <div
                key={conversation.conversation_id}
                className="flex items-center gap-4 rounded-xl p-3 opacity-60"
              >
                {content}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
