"use client";

import { useEffect, useRef, useState } from "react";
import { gaEvent, pixelEvent, readUtm } from "@/lib/track";
import { formatPhone } from "./LeadForm";
import Sym from "./Sym";

export const OBJECT_TYPES = ["საცხოვრებელი", "ოფისი", "კომერციული", "სასტუმრო", "საგანმანათლებლო", "სამრეწველო / საწყობი", "სახლი / ვილა", "სხვა"];
export const ROLES = ["დეველოპერი", "გენერალური კონტრაქტორი", "ობიექტის მფლობელი", "არქიტექტორი / პროექტანტი", "სხვა"];
export const STAGES = ["იდეა / კონცეფცია", "არქიტექტურული პროექტი მზადდება", "მშენებლობა მიმდინარეობს", "კარკასი დასრულებულია", "რეკონსტრუქცია / განახლება"];
export const NEEDS = ["გათბობა და ვენტილაცია", "წყალი და კანალიზაცია", "ელექტროობა", "სახანძრო სისტემები", "BIM კოორდინაცია"];
export const SCOPES = ["პროექტირება", "მონტაჟი", "პროექტირება და მონტაჟი"];
export const TIMING = ["1 თვეში", "1–3 თვეში", "3–6 თვეში", "6 თვის შემდეგ", "ჯერ არ ვიცი"];

type Errors = Partial<Record<"name" | "phone" | "email" | "needs", string>>;

/** Detailed request about a specific building: contact, the object, the scope of work. */
export default function ObjectForm() {
  const [v, setV] = useState({
    name: "",
    phone: "",
    email: "",
    company: "",
    role: ROLES[0],
    objectType: OBJECT_TYPES[0],
    city: "",
    area: "",
    floors: "",
    stage: STAGES[1],
    scope: SCOPES[2],
    timing: TIMING[1],
    message: "",
  });
  const [needs, setNeeds] = useState<string[]>(NEEDS.slice(0, 4));
  const [errors, setErrors] = useState<Errors>({});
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

  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const val = k === "phone" ? formatPhone(e.target.value) : e.target.value;
    setV((x) => ({ ...x, [k]: val }));
    if (k in errors) setErrors((x) => ({ ...x, [k]: undefined }));
  };
  const toggleNeed = (n: string) => {
    setNeeds((x) => (x.includes(n) ? x.filter((y) => y !== n) : [...x, n]));
    if (errors.needs) setErrors((x) => ({ ...x, needs: undefined }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Errors = {};
    if (v.name.trim().length < 2) errs.name = "გთხოვთ, მიუთითოთ სახელი და გვარი.";
    if (v.phone.replace(/\D/g, "").length !== 12) errs.phone = "გთხოვთ, მიუთითოთ სწორი ნომერი: +995 5XX XX XX XX";
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) errs.email = "ელფოსტის მისამართი არასწორია.";
    if (!needs.length) errs.needs = "აირჩიეთ ერთი სისტემა მაინც.";
    setErrors(errs);
    const first = (["name", "phone", "email", "needs"] as const).find((k) => errs[k]);
    if (first) {
      document.getElementById(first === "needs" ? "of-needs" : `of-${first}`)?.focus();
      return;
    }
    setState("sending");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...v,
          name: v.name.trim(),
          email: v.email.trim(),
          needs,
          form: "object",
          website: hp.current?.value ?? "",
          elapsed: Date.now() - started.current,
          page: location.pathname,
          utm: readUtm(),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setState("done");
      gaEvent("generate_lead", { object_type: v.objectType, form: "object", page_path: location.pathname });
      pixelEvent("Lead", { content_category: v.objectType, content_name: "object" });
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div className="form-card of" data-testid="lead-success">
        <div className="form-success" ref={successRef} tabIndex={-1} role="status">
          <Sym k="fire" color="var(--orange)" />
          <p>მადლობა! თქვენი განაცხადი მიღებულია. ინჟინერი დაგიკავშირდებათ სამუშაო დღის განმავლობაში.</p>
        </div>
      </div>
    );
  }

  const chips = (name: keyof typeof v, legend: string, opts: string[]) => (
    <fieldset className="obj-type">
      <legend>{legend}</legend>
      <div className="opts">
        {opts.map((o) => (
          <label key={o}>
            <input type="radio" name={name} value={o} checked={v[name] === o} onChange={set(name)} />
            <span>{o}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
  const select = (name: keyof typeof v, label: string, opts: string[]) => (
    <div className="field">
      <label className="lbl" htmlFor={`of-${name}`}>
        {label}
      </label>
      <select id={`of-${name}`} name={name} value={v[name]} onChange={set(name)}>
        {opts.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </div>
  );
  const err = (k: keyof Errors) =>
    errors[k] && (
      <div className="err" id={`of-${k}-err`}>
        {errors[k]}
      </div>
    );

  return (
    <form className="form-card of" onSubmit={submit} noValidate aria-labelledby="of-title">
      <h2 id="of-title" className="sr-only">
        განაცხადი ობიექტზე
      </h2>

      <div className="of-step">
        <div className="of-num" aria-hidden>
          01
        </div>
        <h3 className="head">საკონტაქტო ინფორმაცია</h3>
        <div className="of-grid">
          <div className="field">
            <label className="lbl" htmlFor="of-name">
              სახელი, გვარი *
            </label>
            <input id="of-name" autoComplete="name" value={v.name} onChange={set("name")} aria-invalid={!!errors.name} aria-describedby={errors.name ? "of-name-err" : undefined} />
            {err("name")}
          </div>
          <div className="field">
            <label className="lbl" htmlFor="of-phone">
              ტელეფონი *
            </label>
            <input
              id="of-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+995 5XX XX XX XX"
              value={v.phone}
              onFocus={() => !v.phone && setV((x) => ({ ...x, phone: "+995 " }))}
              onChange={set("phone")}
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? "of-phone-err" : undefined}
            />
            {err("phone")}
          </div>
          <div className="field">
            <label className="lbl" htmlFor="of-email">
              ელფოსტა
            </label>
            <input id="of-email" type="email" autoComplete="email" value={v.email} onChange={set("email")} aria-invalid={!!errors.email} aria-describedby={errors.email ? "of-email-err" : undefined} />
            {err("email")}
          </div>
          <div className="field">
            <label className="lbl" htmlFor="of-company">
              კომპანია
            </label>
            <input id="of-company" autoComplete="organization" value={v.company} onChange={set("company")} />
          </div>
        </div>
        {chips("role", "თქვენ ხართ", ROLES)}
      </div>

      <div className="of-step">
        <div className="of-num" aria-hidden>
          02
        </div>
        <h3 className="head">ობიექტი</h3>
        {chips("objectType", "ობიექტის ტიპი", OBJECT_TYPES)}
        <div className="of-grid of-grid-3">
          <div className="field">
            <label className="lbl" htmlFor="of-city">
              ქალაქი / მისამართი
            </label>
            <input id="of-city" autoComplete="address-level2" value={v.city} onChange={set("city")} />
          </div>
          <div className="field">
            <label className="lbl" htmlFor="of-area">
              ფართობი, მ²
            </label>
            <input id="of-area" inputMode="numeric" value={v.area} onChange={set("area")} />
          </div>
          <div className="field">
            <label className="lbl" htmlFor="of-floors">
              სართულები
            </label>
            <input id="of-floors" inputMode="numeric" value={v.floors} onChange={set("floors")} />
          </div>
        </div>
        {select("stage", "ობიექტის ეტაპი", STAGES)}
      </div>

      <div className="of-step">
        <div className="of-num" aria-hidden>
          03
        </div>
        <h3 className="head">სამუშაო</h3>
        <fieldset className="obj-type" id="of-needs" tabIndex={-1} aria-describedby={errors.needs ? "of-needs-err" : undefined}>
          <legend>რომელი სისტემები გჭირდებათ</legend>
          <div className="opts">
            {NEEDS.map((n) => (
              <label key={n}>
                <input type="checkbox" checked={needs.includes(n)} onChange={() => toggleNeed(n)} />
                <span>{n}</span>
              </label>
            ))}
          </div>
          {err("needs")}
        </fieldset>
        {chips("scope", "სამუშაოს სახე", SCOPES)}
        {select("timing", "როდის გსურთ დაწყება", TIMING)}
        <div className="field">
          <label className="lbl" htmlFor="of-message">
            დამატებითი ინფორმაცია
          </label>
          <textarea id="of-message" rows={4} value={v.message} onChange={set("message")} placeholder="მაგ.: პროექტის მდგომარეობა, სპეციფიკური მოთხოვნები, ვადები" />
        </div>
      </div>

      <div className="hp" aria-hidden>
        <label htmlFor="of-website">Website</label>
        <input id="of-website" name="website" tabIndex={-1} autoComplete="off" ref={hp} />
      </div>
      <button className="btn btn-orange" type="submit" disabled={state === "sending"}>
        {state === "sending" ? "იგზავნება…" : "განაცხადის გაგზავნა →"}
      </button>
      <p className="of-note">უფასო შეფასება. პასუხს მიიღებთ სამუშაო დღის განმავლობაში.</p>
      <div className="status" role="alert">
        {state === "error" && "გაგზავნა ვერ მოხერხდა. გთხოვთ, დაგვირეკოთ: +995 595 555 335"}
      </div>
    </form>
  );
}
