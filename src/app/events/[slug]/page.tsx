import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EventDetailsView } from "@/features/events/components/EventDetailsView";
import { getPublicEventService } from "@/features/events/server/public-event-service";

// Instant navigation disabled: cacheComponents is not enabled.
export const dynamic = "force-dynamic";


interface EventPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { slug } = await params;

  const event =
    await getPublicEventService().getEventBySlug(slug);

  if (!event) {
    return {
      title: "ط§ظ„ظپط¹ط§ظ„ظٹط© ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط©",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const description = event.status === "cancelled"
    ? `طھظ… ط¥ظ„ط؛ط§ط، ظپط¹ط§ظ„ظٹط© ${event.titleAr} ظپظٹ ط¬ط¯ط©طŒ ظˆط§ظ„ط­ط¬ط² ط؛ظٹط± ظ…طھط§ط­.`
    : event.status === "ended"
      ? `ط§ظ†طھظ‡طھ ظپط¹ط§ظ„ظٹط© ${event.titleAr} ظپظٹ ط¬ط¯ط©طŒ ظˆط§ظ„ط­ط¬ط² ظ…ط؛ظ„ظ‚.`
      : event.status === "sold_out"
        ? `ظ†ظپط¯طھ طھط°ط§ظƒط± ظپط¹ط§ظ„ظٹط© ${event.titleAr} ظپظٹ ط¬ط¯ط© ط­ط§ظ„ظٹظ‹ط§.`
        : event.descriptionAr ?? `ط§ظƒطھط´ظپ طھظپط§طµظٹظ„ ${event.titleAr} ظپظٹ ط¬ط¯ط© ظˆط§ط­ط¬ط² ط¹ط¨ط± ط§ظ„ظ…ظ†طµط© ط§ظ„ط±ط³ظ…ظٹط©.`;

  const image =
    event.coverImageUrl ?? event.imageUrl;

  return {
    title: event.titleAr,
    description,

    openGraph: {
      type: "article",
      locale: "ar_SA",
      siteName: "NAGA HOUSE",
      title: event.titleAr,
      description,
      images: [
        {
          url: image,
          alt: event.titleAr,
        },
      ],
    },

    twitter: {
      card: "summary_large_image",
      title: event.titleAr,
      description,
      images: [image],
    },
  };
}

export default async function EventPage({ params }: EventPageProps) {
  const { slug } = await params;
  const event = await getPublicEventService().getEventBySlug(slug);
  if (!event) notFound();
  return <EventDetailsView event={event} />;
}
