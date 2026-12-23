"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ImagePlus,
  Loader2,
  Mail,
  MapPin,
  Tag,
  Trash2,
  Upload,
} from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  DEFAULT_LOCATION,
  LISTING_IMAGE_BUCKET,
  MARKETPLACE_CATEGORIES,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  buildListingImagePath,
  formatListingPrice,
  getSellerDisplayName,
  getSellerInitials,
  validateImageMeta,
  validateListingInput,
  type MarketplaceCategory,
  type MarketplaceListing,
} from "@/lib/marketplace";
import { MarketplaceHeader } from "./MarketplaceHeader";

type FieldErrorMap = Partial<
  Record<
    "photo" | "title" | "price" | "category" | "sellerEmail" | "location" | "description",
    string
  >
>;

export function CreateListingForm() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<MarketplaceCategory>("Electronics");
  const [location, setLocation] = useState(DEFAULT_LOCATION);
  const [sellerEmail, setSellerEmail] = useState("");
  const [description, setDescription] = useState("");

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrorMap>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleSelectedFile(file: File | null) {
    if (!file) return;
    const error = validateImageMeta(file);
    if (error) {
      setFieldErrors((prev) => ({ ...prev, photo: error }));
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhotoFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setFieldErrors((prev) => ({ ...prev, photo: undefined }));
  }

  function clearPhoto() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPhotoFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const validation = validateListingInput({
      title,
      description,
      price,
      category,
      sellerEmail,
      location,
    });

    const nextErrors: FieldErrorMap = { ...validation.fieldErrors };
    if (photoFile) {
      const photoErr = validateImageMeta(photoFile);
      if (photoErr) nextErrors.photo = photoErr;
    }

    if (!validation.ok || Object.values(nextErrors).some(Boolean)) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      let uploadedImageUrl: string | null = null;

      if (photoFile) {
        const supabase = getSupabaseClient();
        if (!supabase) {
          setSubmitError(
            "Supabase is not configured. Check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
          );
          return;
        }

        const token =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        const storagePath = buildListingImagePath(photoFile.type, token);
        if (!storagePath) {
          setFieldErrors({ photo: "Unsupported image format." });
          return;
        }

        const { error: uploadErr } = await supabase.storage
          .from(LISTING_IMAGE_BUCKET)
          .upload(storagePath, photoFile, {
            contentType: photoFile.type,
            cacheControl: "3600",
            upsert: false,
          });

        if (uploadErr) {
          setSubmitError(`Photo upload failed: ${uploadErr.message}`);
          return;
        }

        const { data: urlData } = supabase.storage
          .from(LISTING_IMAGE_BUCKET)
          .getPublicUrl(storagePath);
        uploadedImageUrl = urlData.publicUrl;
      }

      const response = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          price,
          category,
          sellerEmail,
          location,
          imageUrl: uploadedImageUrl,
        }),
      });

      const payload = (await response.json()) as {
        listing?: MarketplaceListing;
        error?: string;
        fieldErrors?: FieldErrorMap;
      };

      if (!response.ok || !payload.listing) {
        if (payload.fieldErrors) {
          setFieldErrors(payload.fieldErrors);
        }
        setSubmitError(payload.error ?? "Could not publish listing.");
        return;
      }

      router.push(`/listings/${payload.listing.id}?created=1`);
    } catch {
      setSubmitError("Network error while publishing your listing. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const previewPrice =
    price.trim() === "" ? "$0" : formatListingPrice(Number(price));
  const previewTitle = title.trim() || "Item title";
  const previewLocation = location.trim() || DEFAULT_LOCATION;
  const previewSeller = sellerEmail.trim() || "seller@example.com";

  return (
    <div className="min-h-screen bg-[#F0F2F5] text-[#111827]">
      <MarketplaceHeader />

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-[#374151] transition-colors hover:bg-[#E4E6EB] hover:text-[#111827]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Marketplace</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[440px_1fr] lg:items-start">
          {/* Left column: Listing Form */}
          <section
            aria-labelledby="create-listing-heading"
            className="rounded-xl border border-[#DCE1E8] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] sm:p-6"
          >
            <h1
              id="create-listing-heading"
              className="text-xl font-bold tracking-tight text-[#111827]"
            >
              Item for sale
            </h1>
            <p className="mt-1 text-sm text-[#65676B]">
              Add a photo and details below. Your listing publishes immediately with no sign-in required.
            </p>

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              {/* Photo Upload */}
              <div>
                <span className="block text-xs font-semibold text-[#374151]">
                  Photo <span className="font-normal text-[#65676B]">(JPEG, PNG, WebP, GIF up to 5 MB)</span>
                </span>

                <input
                  ref={fileInputRef}
                  id="listing-photo"
                  data-testid="photo-input"
                  type="file"
                  accept={ALLOWED_IMAGE_MIME_TYPES.join(",")}
                  onChange={(event) =>
                    handleSelectedFile(event.target.files?.[0] ?? null)
                  }
                  className="sr-only"
                />

                {previewUrl ? (
                  <div className="mt-2 overflow-hidden rounded-lg border border-[#DCE1E8] bg-[#F7F8FA]">
                    <div className="relative aspect-[16/10] w-full bg-[#E9ECEF]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt="Selected item preview"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <span className="truncate text-xs font-medium text-[#4B5563]">
                        {photoFile?.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold text-[#1877F2] hover:bg-[#E7F3FF]"
                        >
                          Replace
                        </button>
                        <button
                          type="button"
                          onClick={clearPhoto}
                          aria-label="Remove selected photo"
                          className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <label
                    htmlFor="listing-photo"
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(event) => {
                      event.preventDefault();
                      setDragActive(false);
                      handleSelectedFile(event.dataTransfer.files?.[0] ?? null);
                    }}
                    className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-7 text-center transition-colors ${
                      dragActive
                        ? "border-[#1877F2] bg-[#E7F3FF]/60"
                        : "border-[#CBD5E1] bg-[#F9FAFB] hover:border-[#94A3B8] hover:bg-[#F3F4F6]"
                    }`}
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E7F3FF] text-[#1877F2]">
                      <Upload className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="mt-2.5 text-sm font-semibold text-[#111827]">
                      Add photo
                    </span>
                    <span className="mt-0.5 text-xs text-[#65676B]">
                      Click to browse or drag and drop an image
                    </span>
                  </label>
                )}

                {fieldErrors.photo ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-[#B91C1C]">
                    {fieldErrors.photo}
                  </p>
                ) : null}
              </div>

              {/* Title */}
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="listing-title"
                    className="text-xs font-semibold text-[#374151]"
                  >
                    Title <span className="text-[#B91C1C]">*</span>
                  </label>
                  <span className="text-[11px] tabular-nums text-[#65676B]">
                    {title.length}/{MAX_TITLE_LENGTH}
                  </span>
                </div>
                <input
                  id="listing-title"
                  data-testid="title-input"
                  type="text"
                  required
                  maxLength={MAX_TITLE_LENGTH}
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (fieldErrors.title) {
                      setFieldErrors((prev) => ({ ...prev, title: undefined }));
                    }
                  }}
                  placeholder="e.g. 24-Inch Road Bike, Desk Lamp, Sony Camera"
                  className="mt-1.5 h-11 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1877F2] focus:outline-none"
                />
                {fieldErrors.title ? (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                    {fieldErrors.title}
                  </p>
                ) : null}
              </div>

              {/* Price & Category row */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="listing-price"
                    className="block text-xs font-semibold text-[#374151]"
                  >
                    Price (USD) <span className="text-[#B91C1C]">*</span>
                  </label>
                  <div className="relative mt-1.5">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#65676B]">
                      $
                    </span>
                    <input
                      id="listing-price"
                      data-testid="price-input"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      required
                      value={price}
                      onChange={(event) => {
                        setPrice(event.target.value);
                        if (fieldErrors.price) {
                          setFieldErrors((prev) => ({ ...prev, price: undefined }));
                        }
                      }}
                      placeholder="0 for Free"
                      className="h-11 w-full rounded-lg border border-[#CBD5E1] bg-white pl-7 pr-3 text-sm tabular-nums text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1877F2] focus:outline-none"
                    />
                  </div>
                  {fieldErrors.price ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                      {fieldErrors.price}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="listing-category"
                    className="block text-xs font-semibold text-[#374151]"
                  >
                    Category <span className="text-[#B91C1C]">*</span>
                  </label>
                  <select
                    id="listing-category"
                    data-testid="category-select"
                    value={category}
                    onChange={(event) =>
                      setCategory(event.target.value as MarketplaceCategory)
                    }
                    className="mt-1.5 h-11 w-full cursor-pointer rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827] focus:border-[#1877F2] focus:outline-none"
                  >
                    {MARKETPLACE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.category ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                      {fieldErrors.category}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Seller Email & Location */}
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="listing-email"
                    className="block text-xs font-semibold text-[#374151]"
                  >
                    Your Email <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    id="listing-email"
                    data-testid="email-input"
                    type="email"
                    required
                    value={sellerEmail}
                    onChange={(event) => {
                      setSellerEmail(event.target.value);
                      if (fieldErrors.sellerEmail) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          sellerEmail: undefined,
                        }));
                      }
                    }}
                    placeholder="you@example.com"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1877F2] focus:outline-none"
                  />
                  {fieldErrors.sellerEmail ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                      {fieldErrors.sellerEmail}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label
                    htmlFor="listing-location"
                    className="block text-xs font-semibold text-[#374151]"
                  >
                    Location
                  </label>
                  <input
                    id="listing-location"
                    data-testid="location-input"
                    type="text"
                    value={location}
                    onChange={(event) => {
                      setLocation(event.target.value);
                      if (fieldErrors.location) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          location: undefined,
                        }));
                      }
                    }}
                    placeholder="Palo Alto, CA"
                    className="mt-1.5 h-11 w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1877F2] focus:outline-none"
                  />
                  {fieldErrors.location ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                      {fieldErrors.location}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Description */}
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="listing-description"
                    className="text-xs font-semibold text-[#374151]"
                  >
                    Description
                  </label>
                  <span className="text-[11px] tabular-nums text-[#65676B]">
                    {description.length}/{MAX_DESCRIPTION_LENGTH}
                  </span>
                </div>
                <textarea
                  id="listing-description"
                  data-testid="description-input"
                  rows={4}
                  maxLength={MAX_DESCRIPTION_LENGTH}
                  value={description}
                  onChange={(event) => {
                    setDescription(event.target.value);
                    if (fieldErrors.description) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        description: undefined,
                      }));
                    }
                  }}
                  placeholder="Condition, dimensions, pickup preferences, or anything helpful for buyers..."
                  className="mt-1.5 w-full resize-y rounded-lg border border-[#CBD5E1] bg-white p-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1877F2] focus:outline-none"
                />
                {fieldErrors.description ? (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#B91C1C]">
                    {fieldErrors.description}
                  </p>
                ) : null}
              </div>

              {submitError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
                >
                  {submitError}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={submitting}
                data-testid="publish-listing-button"
                className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#1877F2] px-4 text-sm font-semibold text-white shadow-xs transition-all duration-150 hover:bg-[#1565D8] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Publishing Listing...</span>
                  </>
                ) : (
                  <span>Publish Listing</span>
                )}
              </button>
            </form>
          </section>

          {/* Right column: Sticky Live Preview */}
          <section
            aria-label="Live listing preview"
            className="rounded-xl border border-[#DCE1E8] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.05)] lg:sticky lg:top-20"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#E5E7EB] pb-3">
              <h2 className="text-sm font-bold text-[#111827]">Live Preview</h2>
              <span className="rounded-full bg-[#F0F2F5] px-2.5 py-0.5 text-xs font-medium text-[#65676B]">
                Updates as you type
              </span>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-[1.15fr_1fr]">
              <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-[#E5E7EB] bg-[#F3F4F6]">
                {previewUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={previewUrl}
                    alt="Live listing photo preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 text-center text-[#8A94A6]">
                    <ImagePlus className="h-10 w-10" aria-hidden="true" />
                    <p className="mt-2.5 text-sm font-semibold text-[#4B5563]">
                      Listing photo preview
                    </p>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      Add a photo on the left to preview how buyers will see your item.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col">
                <div className="inline-flex w-fit items-center gap-1 rounded-full bg-[#E7F3FF] px-2.5 py-1 text-xs font-semibold text-[#1877F2]">
                  <Tag className="h-3 w-3" aria-hidden="true" />
                  <span>{category}</span>
                </div>

                <h3 className="mt-2.5 break-words text-xl font-bold text-[#111827]">
                  {previewTitle}
                </h3>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#111827]">
                  {previewPrice}
                </p>

                <p className="mt-2 flex items-center gap-1.5 text-xs text-[#65676B]">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Listed just now in {previewLocation}</span>
                </p>

                <div className="mt-4 border-t border-[#E5E7EB] pt-4">
                  <h4 className="text-xs font-semibold tracking-wide text-[#65676B] uppercase">
                    Description
                  </h4>
                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#374151]">
                    {description.trim() ||
                      "Your description will appear here once you add details."}
                  </p>
                </div>

                <div className="mt-5 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                  <p className="text-xs font-semibold tracking-wide text-[#65676B] uppercase">
                    Seller Information
                  </p>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1877F2] text-xs font-bold text-white">
                      {getSellerInitials(previewSeller)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#111827]">
                        {getSellerDisplayName(previewSeller)}
                      </p>
                      <p className="flex items-center gap-1 truncate text-xs text-[#65676B]">
                        <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{previewSeller}</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
