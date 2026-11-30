import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Mail, Ticket, ClipboardList, ChevronDown,
  CircleHelp, MessageCircle, BookOpen, ArrowUpRight
} from "lucide-react";
import "./CustomerPages.css";

const faqs = [
  {
    question: "How do I create a support request?",
    answer: "Open Tickets and select the option to create a ticket. Add a clear subject, description, category and priority, then submit your request."
  },
  {
    question: "Where can I check the progress of my request?",
    answer: "Visit Tickets to see your submitted requests and their latest status. Open an individual ticket to view its details and conversation."
  },
  {
    question: "What do the ticket statuses mean?",
    answer: "Open means the request has been submitted. In progress means the support team is working on it. Pending means it is awaiting an update or action. Resolved means a solution has been provided. Closed means the request is finished."
  },
  {
    question: "Can I provide feedback after a ticket is resolved?",
    answer: "Yes. Open the resolved ticket and use its feedback or review section to rate your support experience and share a comment about the agent."
  },
  {
    question: "What should I include in a support request?",
    answer: "Describe the issue, the steps that led to it, what you expected to happen and what happened instead. Include relevant screenshots or attachments when available."
  }
];

export default function CustomerHelpSupport() {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="rf-customer-help">
      <section className="rf-customer-help-hero">
        <div>
          <span className="rf-customer-dashboard-kicker">CUSTOMER CARE</span>
          <h1>Help &amp; Support</h1>
          <p>Find answers, manage your requests or get in touch with our support team.</p>
        </div>
        <div className="rf-customer-help-hero-icon"><CircleHelp size={34} /></div>
      </section>

      <section className="rf-customer-help-contact">
        <div className="rf-customer-help-contact-icon"><Mail size={22} /></div>
        <div className="rf-customer-help-contact-copy">
          <span>EMAIL SUPPORT</span>
          <h2>Need to get in touch?</h2>
          <p>Send us an email and describe how we can help.</p>
          <a href="mailto:jhanwitiwary@gmail.com">
            jhanwitiwary@gmail.com <ArrowUpRight size={15} />
          </a>
        </div>
        <a className="rf-customer-help-email-button" href="mailto:jhanwitiwary@gmail.com">
          <Mail size={16} /> Email support
        </a>
      </section>

      <section className="rf-customer-help-shortcuts">
        <Link to="/tickets?create=1" className="rf-customer-help-shortcut">
          <span className="rf-customer-help-shortcut-icon"><Ticket size={21} /></span>
          <span><strong>Create a ticket</strong><small>Tell us about a new issue</small></span>
          <ArrowUpRight size={17} />
        </Link>
        <Link to="/tickets" className="rf-customer-help-shortcut">
          <span className="rf-customer-help-shortcut-icon"><ClipboardList size={21} /></span>
          <span><strong>Track my tickets</strong><small>Check updates on your requests</small></span>
          <ArrowUpRight size={17} />
        </Link>
        <Link to="/feedback" className="rf-customer-help-shortcut">
          <span className="rf-customer-help-shortcut-icon"><MessageCircle size={21} /></span>
          <span><strong>Community feedback</strong><small>Read shared customer feedback</small></span>
          <ArrowUpRight size={17} />
        </Link>
      </section>

      <section className="rf-customer-help-faq">
        <div className="rf-customer-help-section-heading">
          <div className="rf-customer-help-faq-icon"><BookOpen size={20} /></div>
          <div>
            <h2>Frequently asked questions</h2>
            <p>Quick answers to common support questions</p>
          </div>
        </div>

        <div className="rf-customer-help-faq-list">
          {faqs.map((faq, index) => (
            <div className={`rf-customer-help-faq-item ${openFaq === index ? "is-open" : ""}`} key={faq.question}>
              <button
                type="button"
                aria-expanded={openFaq === index}
                onClick={() => setOpenFaq(openFaq === index ? -1 : index)}
              >
                <span>{faq.question}</span>
                <ChevronDown size={18} />
              </button>
              {openFaq === index && <p>{faq.answer}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
