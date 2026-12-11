/**
 * Service categories used when resolving / closing a ticket.
 * Source: "Small Company Ticket Categories and Subcategories" (IT Support Ticket Closure – Category Guide).
 * To customise: add, remove or rename entries below. Stored on the ticket as plain text,
 * so changing this list never breaks tickets that were already closed.
 */
export type ServiceSubcategory = { name: string; scope: string };

export const SERVICE_CATEGORIES: Record<string, ServiceSubcategory[]> = {
  "Hardware": [
    {
      "name": "Laptop/Desktop issue",
      "scope": "System not starting, slow performance, overheating, random shutdown"
    },
    {
      "name": "Monitor/Display",
      "scope": "No display, flickering, resolution issue, external monitor not detected"
    },
    {
      "name": "Keyboard/Mouse/Peripherals",
      "scope": "Keyboard, mouse, webcam, headset, printer cable or USB device issue"
    },
    {
      "name": "Printer/Scanner",
      "scope": "Paper jam, print quality, printer offline, scanner not working"
    },
    {
      "name": "Network device",
      "scope": "Router, switch, access point or cabling fault"
    }
  ],
  "Software": [
    {
      "name": "Operating system",
      "scope": "Windows/macOS error, update issue, driver problem, OS configuration"
    },
    {
      "name": "Application error",
      "scope": "Business application crash, error message, feature not working"
    },
    {
      "name": "Software installation/Update",
      "scope": "Install, uninstall, upgrade, patch or compatibility issue"
    },
    {
      "name": "License/Activation",
      "scope": "Product activation, subscription or license assignment issue"
    },
    {
      "name": "Performance",
      "scope": "Application freezing, slow launch, high resource usage"
    }
  ],
  "Network & Connectivity": [
    {
      "name": "Internet connectivity",
      "scope": "No internet, intermittent connection, slow browsing"
    },
    {
      "name": "Wi-Fi connectivity",
      "scope": "Cannot connect to Wi-Fi, weak signal, authentication issue"
    },
    {
      "name": "LAN/VPN connectivity",
      "scope": "Wired network, remote access or VPN connection issue"
    },
    {
      "name": "DNS/IP configuration",
      "scope": "IP conflict, DHCP, DNS resolution or network configuration"
    },
    {
      "name": "Network access",
      "scope": "Shared drive, network printer or internal resource inaccessible"
    }
  ],
  "Email & Collaboration": [
    {
      "name": "Email access",
      "scope": "Cannot sign in, mailbox unavailable, account setup"
    },
    {
      "name": "Email sending/Receiving",
      "scope": "Mail delivery failure, bounce-back, delayed or missing emails"
    },
    {
      "name": "Calendar/Contacts",
      "scope": "Calendar sharing, sync, invitation or contact sync issue"
    },
    {
      "name": "Teams/Video meetings",
      "scope": "Audio/video, meeting join, chat or collaboration issue"
    },
    {
      "name": "Mailbox configuration",
      "scope": "Signature, rules, forwarding, storage or mailbox settings"
    }
  ],
  "Access & Accounts": [
    {
      "name": "New user setup",
      "scope": "Create account, assign standard access and configure profile"
    },
    {
      "name": "Password Reset/Unlock",
      "scope": "Forgotten password, locked account or password expiry"
    },
    {
      "name": "Access Permission",
      "scope": "Folder, application, shared mailbox or system permission"
    },
    {
      "name": "MFA/Authentication",
      "scope": "MFA enrollment, verification or sign-in challenge"
    },
    {
      "name": "User Exit/Deactivation",
      "scope": "Disable account, revoke access and hand over resources"
    }
  ],
  "Security": [
    {
      "name": "Antivirus/Endpoint protection",
      "scope": "Threat alert, scan, agent health or protection status"
    },
    {
      "name": "Phishing/Suspicious email",
      "scope": "Report, investigate and remove suspicious message"
    },
    {
      "name": "Device/Account compromise",
      "scope": "Suspicious login, malware concern or compromised account response"
    },
    {
      "name": "Security policy",
      "scope": "Firewall, encryption, screen lock or policy configuration"
    },
    {
      "name": "Security awareness",
      "scope": "User guidance or security-related query resolved"
    }
  ],
  "Data & Backup": [
    {
      "name": "File recovery",
      "scope": "Restore deleted, overwritten or inaccessible files"
    },
    {
      "name": "Backup failure",
      "scope": "Failed, missed or incomplete backup job"
    },
    {
      "name": "Backup/Restore request",
      "scope": "Scheduled restore, backup verification or recovery test"
    },
    {
      "name": "Shared storage",
      "scope": "Shared folder, permissions, sync or storage capacity"
    },
    {
      "name": "Data migration",
      "scope": "Move files, mailbox or user data to another device/platform"
    }
  ],
  "Business Applications": [
    {
      "name": "ERP/CRM",
      "scope": "Login, workflow, report or transaction issue in ERP/CRM"
    },
    {
      "name": "HR/Payroll/Attendance",
      "scope": "Employee records, payroll, attendance or leave system issue"
    },
    {
      "name": "Accounting/Finance",
      "scope": "Accounting software, invoice, tax or finance workflow issue"
    },
    {
      "name": "Other business application",
      "scope": "Issue with a company-specific or third-party business tool"
    }
  ],
  "Website & Hosting": [
    {
      "name": "Website unavailable",
      "scope": "Website down, server error or domain not resolving"
    },
    {
      "name": "Website content/Update",
      "scope": "Text, image, page or content update"
    },
    {
      "name": "Domain/SSL/DNS",
      "scope": "Domain renewal, SSL certificate or DNS configuration"
    },
    {
      "name": "Hosting/Server",
      "scope": "Hosting resource, deployment, server or uptime issue"
    },
    {
      "name": "Website form/Integration",
      "scope": "Contact form, API, payment or third-party integration issue"
    }
  ],
  "Mobile & Devices": [
    {
      "name": "Mobile email/Apps",
      "scope": "Email or business app setup and sync on mobile"
    },
    {
      "name": "Mobile device issue",
      "scope": "Device setup, performance, update or connectivity"
    },
    {
      "name": "Device enrollment",
      "scope": "MDM enrollment, compliance or work profile setup"
    },
    {
      "name": "Device handover",
      "scope": "New device preparation, replacement or employee handover"
    }
  ],
  "IT Request": [
    {
      "name": "New equipment request",
      "scope": "Request for laptop, monitor, accessories or replacement"
    },
    {
      "name": "Software/Access request",
      "scope": "Request for approved software, account or permissions"
    },
    {
      "name": "Configuration/Setup",
      "scope": "New workstation, printer, application or workspace setup"
    },
    {
      "name": "How-to/User guidance",
      "scope": "User question, training or instructions provided"
    },
    {
      "name": "Routine maintenance",
      "scope": "Preventive maintenance, cleanup, updates or health check"
    }
  ],
  "Other": [
    {
      "name": "Duplicate ticket",
      "scope": "Duplicate of another ticket; reference the master ticket"
    },
    {
      "name": "No fault found",
      "scope": "Issue could not be reproduced or no fault was identified"
    },
    {
      "name": "User error/How-to",
      "scope": "Resolved through user guidance or correction of usage"
    },
    {
      "name": "Third-party/vendor issue",
      "scope": "Resolved after vendor action or external service restoration"
    },
    {
      "name": "Cancelled/Withdrawn",
      "scope": "Requester cancelled or no longer required"
    }
  ]
};

export const SERVICE_CATEGORY_NAMES = Object.keys(SERVICE_CATEGORIES);

export const CLOSURE_TYPES = [
  'Resolved',
  'Workaround provided',
  'User guidance',
  'Vendor resolved',
  'Duplicate',
  'Cancelled',
  'No fault found',
] as const;
export type ClosureType = (typeof CLOSURE_TYPES)[number];

export const USER_CONFIRMED_OPTIONS = ['Yes', 'No', 'Not applicable'] as const;
export type UserConfirmed = (typeof USER_CONFIRMED_OPTIONS)[number];
