"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Instagram,
  MapPin,
  Phone,
  Mail,
} from "lucide-react";
import { FaTikTokIcon } from "@/components/icons/fa-tiktok-icon";
import { platformContact, platformSocialLinks } from "@/lib/contact-info";

const footerLinks = {
  platform: [
    { name: "Home", href: "/" },
    { name: "Courses", href: "#courses" },
    { name: "Forum", href: "/forums" },
    { name: "Certificate Checker", href: "/certificate-checker" },
    { name: "Contact", href: "/contact" },
  ],
};


export function LandingFooter() {
  const [showScrollTop, setShowScrollTop] = useState(false);
  const whatsappLink = "https://wa.me/+250 729 119 833";

  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 200);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <footer
      id="contact"
      className="relative w-full bg-panel text-panel-foreground scroll-mt-20 dark:bg-panel"
    >
      <div className="container mx-auto px-6 md:px-8 lg:px-32">
        <div>
          {/* Main Footer Content */}
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 py-10">
            {/* Left Section - Branding */}
            <div className="">
              <div className="flex items-center space-x-3">
                <Image
                  src="/igavuba-logo.png"
                  alt="Logo"
                  width={120}
                  height={100}
                />
              </div>
              <p className="text-sm text-panel-subtle mt-8 max-w-xs lg:mx-0">
                Connecting learners with world-class education from leading
                institutions worldwide.
              </p>
            </div>

            {/* Platform Links */}
            <div className="">
              <h3 className="text-sm font-semibold mb-3 text-panel-foreground uppercase">
                Platform
              </h3>
              <ul className="space-y-2">
                {footerLinks.platform.map((link) => (
                  <li key={link.name}>
                    <Link
                      href={link.href}
                      className="text-sm text-panel-subtle hover:text-panel-foreground transition-colors"
                    >
                      {link.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact Info & Social */}
            <div className="">
              <h3 className="text-sm font-semibold mb-3 text-panel-foreground uppercase">
                Contact
              </h3>
              <div className="space-y-3">
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-3">
                    <MapPin className="w-4 h-4 text-panel-muted flex-shrink-0" />
                    <a
                      href={platformContact.mapLinkUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-panel-subtle hover:text-panel-foreground transition-colors"
                    >
                      {platformContact.address}
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-panel-muted flex-shrink-0" />
                    <a
                      href={platformContact.phoneHref}
                      className="text-panel-subtle hover:text-panel-foreground transition-colors"
                    >
                      +250 729 119 833
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-panel-muted flex-shrink-0" />
                    <a
                      href={`mailto:${platformContact.emails[0]}`}
                      className="text-panel-subtle hover:text-panel-foreground transition-colors"
                    >
                      {platformContact.emails[0]}
                    </a>
                  </div>
                </div>
                {/* Social Media Links */}
                <div className="flex items-center lg:justify-start gap-3 pt-2">
                  {platformSocialLinks.map((social) => (
                    <Link
                      key={social.name}
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      className="w-8 h-8 rounded-full bg-panel hover:bg-panel flex items-center justify-center transition-colors"
                      aria-label={social.name}
                    >
                      {social.name === "TikTok" ? (
                        <FaTikTokIcon />
                      ) : (
                        <Instagram className="w-4 h-4" />
                      )}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Section */}
          <div className="pt-6 pb-8 border-t border-panel-border">
            <div className="flex flex-col items-center gap-2 text-center py-4">
              <p className="text-xs text-panel-muted">
                © {new Date().getFullYear()} IGAKARE. All rights reserved.
              </p>
              <p className="text-xs text-panel-muted">
                Powered by{" "}
                <a
                  href="https://www.cdyagency.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-panel-foreground transition-colors font-medium"
                >
                  CDY Agency
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
