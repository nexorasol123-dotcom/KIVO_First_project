import { useEffect, useState } from "react";
import { Clock3, ArrowUpRight, CalendarDays } from "lucide-react";
import { useBusiness } from "../business/useBusiness";
import { jobDeadline } from "../../../electron/job-domain.mjs";
import { jobToday } from "./jobClock";
import "./jobs.css";
export function JobDeadlineAlerts() {
  const { state, error } = useBusiness(),
    [today, setToday] = useState(jobToday);
  useEffect(() => {
    const timer = setInterval(() => setToday(jobToday()), 60000);
    return () => clearInterval(timer);
  }, []);
  const jobs = state.jobs || [],
    late = jobs.filter((j) => jobDeadline(j, today) === "Overdue"),
    due = jobs.filter((j) => jobDeadline(j, today) === "Due today");
  return (
    <section className="job-deadline-dashboard">
      <div>
        <span>
          <Clock3 size={17} /> DELIVERY RADAR
        </span>
        <h2>Keep every promise in sight.</h2>
        <small>Asia/Colombo · {today}</small>
      </div>
      <a href="#jobs">
        <strong>{late.length}</strong>
        <span>Overdue jobs</span>
        <ArrowUpRight size={15} />
      </a>
      <a href="#jobs">
        <strong>{due.length}</strong>
        <span>Due today</span>
        <CalendarDays size={16} />
      </a>
      <div className="job-deadline-list">
        {error ? (
          <small>{error}</small>
        ) : (
          [...late, ...due].slice(0, 3).map((j) => (
            <a key={j.id} href={`#jobs/${j.id}`}>
              <span>
                {j.number} · {j.title}
              </span>
              <b>{jobDeadline(j, today)}</b>
            </a>
          ))
        )}
        {!error && !late.length && !due.length && (
          <small>
            No open jobs due or overdue.{" "}
            <a href="#jobs">Open Job Workspace →</a>
          </small>
        )}
      </div>
    </section>
  );
}
