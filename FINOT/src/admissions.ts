import { jsPDF } from "jspdf";
import { rosterHashes, rosterSalt } from "./rosterHashes";
import { assetUrl } from "./assets";

export type Letter = {
  name: string;
  firstName: string;
  headline: string;
  announcement: string;
  paragraphs: string[];
};

export const mismatch =
  "We couldn't locate an application matching that name. Please check your spelling and try again.";
export const unavailable =
  "Application access is temporarily unavailable. Please try again later.";

let mode: "server" | "static" | null = null;

export function normalizeName(value: string) {
  return value.trim().normalize("NFC").replace(/\s+/g, " ");
}

function displayName(value: string) {
  return normalizeName(value)
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

export function makeLetter(name: string): Letter {
  const fullName = normalizeName(name);
  const firstName = fullName.split(" ")[0];
  return {
    name: fullName,
    firstName,
    headline: `CONGRATULATIONS, ${firstName.toUpperCase()}!`,
    announcement: "YOU'VE BEEN ACCEPTED!",
    paragraphs: [
      `Dear ${fullName},`,
      "On behalf of the Finot Initiative Admissions Committee, we are delighted to offer you a position as a Student Contributor.",
      "Your interest, commitment, and willingness to contribute to meaningful work have brought you to this moment.",
      "We look forward to having you as part of our growing community and seeing the impact we can create together.",
      "Your journey with Finot begins here.",
    ],
  };
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function verifyStatic(name: string) {
  const hash = await sha256(rosterSalt + normalizeName(name).toLowerCase());
  let valid = false;
  for (const record of rosterHashes) {
    let difference = record.length ^ hash.length;
    for (let i = 0; i < record.length; i++)
      difference |= record.charCodeAt(i) ^ hash.charCodeAt(i);
    if (difference === 0) valid = true;
  }
  return valid;
}

async function request(path: string, body?: unknown) {
  const response = await fetch(`/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  });
  const type = response.headers.get("content-type") || "";
  if (response.status === 429)
    throw new Error("Too many attempts. Please wait a few minutes and try again.");
  if (response.status === 401) throw new Error(mismatch);
  if (response.ok && type.includes("application/json")) return response.json();
  if (response.status === 404 || type.includes("text/html")) return null;
  throw new Error(unavailable);
}

export async function accessApplication(input: string): Promise<Letter> {
  const name = normalizeName(input);
  try {
    const data = await request("access", { name });
    if (data?.name) {
      mode = "server";
      return makeLetter(data.name);
    }
  } catch (error) {
    if (error instanceof Error && error.message === mismatch) throw error;
  }

  // Static-host fallback. The production Express service performs authoritative,
  // rate-limited roster verification and never uses this client-side path.
  mode = "static";
  if (!(await verifyStatic(name))) throw new Error(mismatch);
  return makeLetter(displayName(name));
}

export async function restoreSession(): Promise<Letter | null> {
  try {
    const data = await request("session");
    if (data?.name) {
      mode = "server";
      return makeLetter(data.name);
    }
  } catch {
    /* A refresh in static mode intentionally returns to identification. */
  }
  mode = "static";
  return null;
}

export async function revealDecision(fallbackName: string): Promise<Letter> {
  if (mode === "static") return makeLetter(fallbackName);
  try {
    const data = await request("reveal", {});
    if (data?.name) return makeLetter(data.name);
  } catch (error) {
    if (error instanceof Error && error.message === mismatch) throw error;
  }
  mode = "static";
  return makeLetter(fallbackName);
}

async function logoDataUrl() {
  const image = new Image();
  image.src = assetUrl("finot.svg");
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 360;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(image, 30, 30, 300, 300);
  return canvas.toDataURL("image/png");
}

export async function downloadLetter(letter: Letter) {
  if (mode === "server") {
    const response = await fetch("/api/letter.pdf");
    if (
      response.ok &&
      response.headers.get("content-type")?.includes("application/pdf")
    ) {
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "Finot-Initiative-2026-Acceptance.pdf";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      return;
    }
  }

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const navy: [number, number, number] = [5, 36, 76];
  const blue: [number, number, number] = [8, 127, 224];
  const yellow: [number, number, number] = [255, 198, 0];
  const red: [number, number, number] = [239, 43, 53];
  const green: [number, number, number] = [7, 155, 94];
  const paper: [number, number, number] = [251, 246, 234];
  const gold: [number, number, number] = [174, 132, 53];

  doc.setFillColor(...paper);
  doc.rect(0, 0, 210, 297, "F");
  doc.setDrawColor(...gold).setLineWidth(0.5);
  doc.rect(7, 7, 196, 283);
  doc.setDrawColor(214, 197, 164).setLineWidth(0.2);
  doc.rect(9, 9, 192, 279);

  const logo = await logoDataUrl();
  doc.addImage(logo, "PNG", 92.5, 14, 25, 25);
  doc.setTextColor(...navy).setFont("times", "bold").setFontSize(19);
  doc.text("FINOT INITIATIVE", 105, 47, { align: "center" });
  doc.setFont("helvetica", "bold").setFontSize(8.2);
  doc.text("OFFICE OF STUDENT ADMISSIONS", 105, 53, { align: "center" });

  [blue, yellow, red, green].forEach((color, index) => {
    doc.setFillColor(...color);
    doc.roundedRect(87 + index * 9.2, 57, 7.4, 2.1, 0.8, 0.8, "F");
  });

  doc.setDrawColor(...gold).setLineWidth(0.3);
  doc.line(25, 65, 185, 65);
  doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(...gold);
  doc.text("ADMISSION DECISION  /  2026 RECRUITMENT CYCLE", 105, 73, {
    align: "center",
  });
  doc.setFont("times", "normal").setFontSize(13).setTextColor(...navy);
  doc.text(`Applicant: ${letter.name}`, 105, 84, { align: "center" });

  doc.setFont("times", "bold").setFontSize(34).setTextColor(...green);
  doc.text("ACCEPTED", 105, 104, { align: "center" });
  doc.setFont("times", "bold").setFontSize(17).setTextColor(...navy);
  doc.text(letter.headline, 105, 117, { align: "center" });
  doc.setFont("helvetica", "bold").setFontSize(10.5);
  doc.text(letter.announcement, 105, 125, { align: "center" });

  let y = 140;
  for (const paragraph of letter.paragraphs) {
    doc.setFont("times", "normal").setFontSize(12.5).setTextColor(30, 42, 57);
    const lines = doc.splitTextToSize(paragraph, 154);
    doc.text(lines, 28, y);
    y += lines.length * 5.2 + 5.2;
  }

  doc.setFont("times", "bold").setFontSize(15).setTextColor(...gold);
  doc.text("WELCOME TO FINOT!", 105, 246, { align: "center" });
  doc.setDrawColor(...gold);
  doc.line(25, 254, 185, 254);
  doc.setFont("times", "bold").setFontSize(12.5).setTextColor(...navy);
  doc.text("FINOT INITIATIVE", 105, 266, { align: "center" });
  doc.setFont("times", "italic").setFontSize(12);
  doc.text("Admissions Committee", 105, 273, { align: "center" });
  doc.save("Finot-Initiative-2026-Acceptance.pdf");
}
