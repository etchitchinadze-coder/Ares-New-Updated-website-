"use client";

import { useEffect, useRef, useState } from "react";
import { gaEvent, pixelEvent, readUtm } from "@/lib/track";
import Sym from "./Sym";

const TYPES = ["საცხოვრებელი", "ოფისი", "კომერციული", "სახლი / ვილა", "სხვა"];

export function formatPhone(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("995")) d = d.slice(3);
  d = d.slice(0, 9);
  const parts = [d.slice(0, 3), d.slice(3, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return "+995 " + parts.join(" ");
}

export default function LeadForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [type, setType] = useState(TYPES[0]);
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const started = useRef(0);
  const hp = useRef<HTMLInputElement>(null);
  const successRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    started.current = Date.now();
  }, []);
  useEffect(() => {
    if (state === "done") successRef.current?.focus();
  }, [state]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof errors = {};
    if (name.trim().length < 2) errs.name = "გთხოვთ, მიუთითოთ სახელი და გვარი.";
    if (phone.replace(/\D/g, "").length !== 12) errs.phone = "გთხოვთ, მიუთითოთ სწორი ნომერი: +995 5XX XX XX XX";
    setErrors(errs);
    if (Object.keys(errs).length) {
      (document.getElementById(errs.name ? "lf-name" : "lf-phone") as HTMLInputElement)?.focus();
      return;
    }
    setState("sending");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone,
          company: company.trim(),
          objectType: type,
          website: hp.current?.value ?? "",
          elapsed: Date.now() - started.current,
          page: location.pathname,
          utm: readUtm(),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("done");
      gaEvent("generate_lead", { object_type: type, form: "consultation", page_path: location.pathname });
      pixelEvent("Lead", { content_category: type, content_name: "consultation" });
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="form-card" data-testid="lead-success">
        <div className="form-success" ref={successRef} tabIndex={-1} role="status">
          <Sym k="fire" color="var(--orange)" />
          <p>მადლობა! დაგიკავშირდებით სამუშაო დღის განმავლობაში.</p>
        </div>
      </div>
    );
  }

  return (
    <form className="form-card" onSubmit={submit} noValidate aria-labelledby="lf-title">
      <h3 id="lf-title" className="head">
        მოთხოვნის გაგზავნა
      </h3>
      <div className="field">
        <label className="lbl" htmlFor="lf-name">
          სახელი, გვარი
        </label>
        <input
          id="lf-name"
          name="name"
          autoComplete="name"
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name) setErrors((x) => ({ ...x, name: undefined }));
          }}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "lf-name-err" : undefined}
        />
        {errors.name && (
          <div className="err" id="lf-name-err">
            {errors.name}
          </div>
        )}
      </div>
      <div className="field">
        <label className="lbl" htmlFor="lf-phone">
          ტელეფონი
        </label>
        <input
          id="lf-phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          placeholder="+995 5XX XX XX XX"
          value={phone}
          onFocus={() => !phone && setPhone("+995 ")}
          onChange={(e) => {
            setPhone(formatPhone(e.target.value));
            if (errors.phone) setErrors((x) => ({ ...x, phone: undefined }));
          }}
          aria-invalid={!!errors.phone}
          aria-describedby={errors.phone ? "lf-phone-err" : undefined}
        />
        {errors.phone && (
          <div className="err" id="lf-phone-err">
            {errors.phone}
          </div>
        )}
      </div>
      <div className="field">
        <label className="lbl" htmlFor="lf-company">
          კომპანია (არასავალდებულო)
        </label>
        <input id="lf-company" name="company" autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} />
      </div>
      <div className="hp" aria-hidden>
        <label htmlFor="lf-website">Website</label>
        <input id="lf-website" name="website" tabIndex={-1} autoComplete="off" ref={hp} />
      </div>
      <fieldset className="obj-type">
        <legend>ობიექტის ტიპი</legend>
        <div className="opts">
          {TYPES.map((t) => (
            <label key={t}>
              <input type="radio" name="objectType" value={t} checked={type === t} onChange={() => setType(t)} />
              <span>{t}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className="btn btn-orange" type="submit" disabled={state === "sending"}>
        {state === "sending" ? "იგზავნება…" : "გაგზავნა →"}
      </button>
      <a className="lf-more" href="/contact">
        გაქვთ კონკრეტული ობიექტი? შეავსეთ დეტალური განაცხადი →
      </a>
      <div className="status" role="alert">
        {state === "error" && "გაგზავნა ვერ მოხერხდა. გთხოვთ, დაგვირეკოთ: +995 595 555 335"}
      </div>
    </form>
  );
}
