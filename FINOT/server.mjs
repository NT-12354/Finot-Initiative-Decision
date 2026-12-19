import express from "express";
import { rateLimit } from "express-rate-limit";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import PDFDocument from "pdfkit";
import svg from "svg-to-pdfkit";

const rosterFile = new URL("./server/applicants.json", import.meta.url);
const rosterData = JSON.parse(readFileSync(rosterFile, "utf8"));
const applicants = rosterData.applicants;
if (applicants.length !== 11 || new Set(applicants).size !== 11) {
  throw new Error("The official roster must contain exactly 11 unique applicants.");
}

const normalize = (value) =>
  typeof value === "string" ? value.trim().normalize("NFC").replace(/\s+/g, " ") : "";
const byNormalizedName = new Map(
  applicants.map((name) => [normalize(name).toLocaleLowerCase(), name]),
);

const sessions = new Map();
const sessionTtl = 20 * 60 * 1000;
setInterval(() => {
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expires <= now) sessions.delete(token);
  }
}, 60_000).unref();

const app = express();
const production = process.env.NODE_ENV === "production";
const cookieName = production ? "__Host-finot-session" : "finot-session";

app.disable("x-powered-by");
if (process.env.TRUST_PROXY) app.set("trust proxy", Number(process.env.TRUST_PROXY) || 1);

app.use(
  "/api",
  (request, response, next) => {
    response.set({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    if (
      request.method === "POST" &&
      (!request.is("application/json") ||
        request.headers["sec-fetch-site"] === "cross-site")
    ) {
      return response.sendStatus(403);
    }
    request.sessionToken = (request.headers.cookie || "")
      .split("; ")
      .find((cookie) => cookie.startsWith(`${cookieName}=`))
      ?.split("=")[1];
    next();
  },
  express.json({ limit: "4kb" }),
);

app.post(
  "/api/access",
  rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 12,
    standardHeaders: true,
    legacyHeaders: false,
  }),
  (request, response) => {
    const submittedName = normalize(request.body?.name);
    const officialName = byNormalizedName.get(submittedName.toLocaleLowerCase());
    if (!officialName || submittedName.length > 150) {
      return response.status(401).json({
        message:
          "We couldn't locate an application matching that name. Please check your spelling and try again.",
      });
    }

    sessions.delete(request.sessionToken);
    const token = randomBytes(32).toString("hex");
    sessions.set(token, {
      name: officialName,
      revealed: false,
      expires: Date.now() + sessionTtl,
    });

    response
      .cookie(cookieName, token, {
        httpOnly: true,
        secure: production,
        sameSite: "strict",
        maxAge: sessionTtl,
        path: "/",
      })
      .json({ name: officialName, decision: "ACCEPTED" });
  },
);

function requireSession(request, response, next) {
  const session = sessions.get(request.sessionToken);
  if (!session || session.expires <= Date.now()) {
    return response.status(401).json({ message: "Session expired." });
  }
  session.expires = Date.now() + sessionTtl;
  request.applicantSession = session;
  next();
}

app.use("/api", requireSession);

app.get("/api/session", (request, response) => {
  response.json({ name: request.applicantSession.name, decision: "ACCEPTED" });
});

app.post("/api/exit", (request, response) => {
  sessions.delete(request.sessionToken);
  response.clearCookie(cookieName, { path: "/" });
  response.sendStatus(204);
});

function acceptanceLetter(fullName) {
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

app.post("/api/reveal", (request, response) => {
  request.applicantSession.revealed = true;
  response.json(acceptanceLetter(request.applicantSession.name));
});

const logo = readFileSync(new URL("./public/finot.svg", import.meta.url), "utf8");
app.get(
  "/api/letter.pdf",
  rateLimit({ windowMs: 10 * 60 * 1000, limit: 30 }),
  (request, response) => {
    if (!request.applicantSession.revealed) return response.sendStatus(403);
    const letter = acceptanceLetter(request.applicantSession.name);
    const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: true });

    response.setHeader("Content-Type", "application/pdf");
    response.setHeader(
      "Content-Disposition",
      'attachment; filename="Finot-Initiative-2026-Acceptance.pdf"',
    );
    doc.pipe(response);

    const navy = "#061b3a";
    const gold = "#ae8435";
    const green = "#177a50";
    const pageWidth = 595.28;

    doc.rect(0, 0, pageWidth, 841.89).fill("#fffdf7");
    doc
      .rect(21, 21, pageWidth - 42, 799.89)
      .lineWidth(0.7)
      .stroke(gold);
    doc
      .rect(26, 26, pageWidth - 52, 789.89)
      .lineWidth(0.25)
      .stroke("#d6c5a4");

    svg(doc, logo, pageWidth / 2 - 27.5, 39, { width: 55, height: 55 });
    const center = (text, y, size, font = "Times-Roman", color = navy) => {
      doc.fillColor(color).font(font).fontSize(size).text(text, 44, y, {
        width: pageWidth - 88,
        align: "center",
      });
    };

    center("FINOT INITIATIVE", 101, 20);
    center("OFFICE OF STUDENT ADMISSIONS", 129, 8.5, "Helvetica-Bold", "#52627a");

    const colors = ["#087fe0", "#ffc600", "#ef2b35", "#079b5e"];
    colors.forEach((color, index) => {
      doc.roundedRect(pageWidth / 2 - 23 + index * 12, 148, 9.5, 3, 1.2, 1.2).fill(color);
    });

    doc.moveTo(72, 162).lineTo(pageWidth - 72, 162).lineWidth(0.45).stroke(gold);
    center("ADMISSION DECISION   /   2026 RECRUITMENT CYCLE", 174, 9, "Helvetica-Bold", gold);
    center(`Applicant: ${letter.name}`, 196, 14);
    center("ACCEPTED", 226, 42, "Times-Bold", green);
    center(letter.headline, 286, 18, "Times-Bold");
    center(letter.announcement, 315, 11, "Helvetica-Bold", "#b07a16");

    let y = 354;
    for (const paragraph of letter.paragraphs) {
      doc.font("Times-Roman").fontSize(13.2).fillColor("#2d3c50");
      doc.text(paragraph, 72, y, { width: pageWidth - 144, lineGap: 4.5 });
      y = doc.y + 13;
    }

    center("WELCOME TO FINOT!", 684, 17, "Times-Bold", gold);
    doc.moveTo(72, 711).lineTo(pageWidth - 72, 711).stroke("#d7c49a");
    center("FINOT INITIATIVE", 731, 13, "Times-Bold");
    center("Admissions Committee", 752, 13, "Times-Italic", "#33465f");
    doc.end();
  },
);

app.use(express.static("dist", { dotfiles: "deny", index: "index.html" }));
app.listen(Number(process.env.PORT || 3000), process.env.HOST || "127.0.0.1");
