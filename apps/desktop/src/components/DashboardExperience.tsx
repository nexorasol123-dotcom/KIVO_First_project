import {
  ArrowUpRight,
  Sparkles,
  ShieldCheck,
  Printer,
  CalendarDays,
  Wallet,
  Calculator,
} from "lucide-react";
export function DashboardExperience({
  active,
  pending,
}: {
  active: number;
  pending: number;
}) {
  return (
    <section className="dashboard-experience">
      <div className="dashboard-spotlight">
        <div className="spotlight-orbit" aria-hidden="true" />
        <div className="spotlight-content">
          <span>
            <Sparkles size={15} /> YOUR CREATIVE COMMAND CENTRE
          </span>
          <h2>
            A clearer day.
            <br />
            <em>A brighter workflow.</em>
          </h2>
          <p>From first idea to the final print, your workspace is ready.</p>
          <div className="spotlight-actions">
            <a href="#promotions">
              Create a campaign <ArrowUpRight size={16} />
            </a>
            <a href="#cheques">
              Open Cheque Studio <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
        <div className="spotlight-live">
          <span>WORKSPACE PULSE</span>
          <div>
            <strong>{active}</strong>
            <small>Active print jobs</small>
          </div>
          <div>
            <strong>{pending}</strong>
            <small>Awaiting approval</small>
          </div>
          <p>
            <ShieldCheck size={13} /> Your local workspace
          </p>
        </div>
      </div>
      <div className="dashboard-launchpad">
        {[
          {
            name: "Cost & billing",
            hint: "Estimate, quote and invoice",
            href: "#business",
            icon: Calculator,
          },
          {
            name: "Backup & restore",
            hint: "Keep your workspace portable",
            href: "#backup",
            icon: ShieldCheck,
          },
          {
            name: "Certificates",
            hint: "Celebrate every achievement",
            href: "#certificates",
            icon: ShieldCheck,
          },
          {
            name: "Cheque Studio",
            hint: "Scan, align and prepare",
            href: "#cheques",
            icon: Wallet,
          },
          {
            name: "Numbering",
            hint: "Precision in every sequence",
            href: "#numbering",
            icon: Printer,
          },
          {
            name: "Calendars",
            hint: "Design the days ahead",
            href: "#calendars",
            icon: CalendarDays,
          },
        ].map(({ name, hint, href, icon: Icon }) => (
          <a key={href} href={href}>
            <span className="launch-icon">
              <Icon size={21} />
            </span>
            <div>
              <strong>{name}</strong>
              <small>{hint}</small>
            </div>
            <ArrowUpRight size={16} />
          </a>
        ))}
      </div>
    </section>
  );
}
