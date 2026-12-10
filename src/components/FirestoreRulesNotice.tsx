import { useState } from 'react';
import { Check, Copy, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import { FIREBASE_PROJECT_ID } from '../firebase';

const RECOMMENDED_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }

    function isSignedIn() {
      return request.auth != null;
    }

    function isOwner(userId) {
      return isSignedIn() && request.auth.uid == userId;
    }

    function isAdmin() {
      return isSignedIn() && (
        exists(/databases/$(database)/documents/admins/$(request.auth.uid)) ||
        (request.auth.token.email == 'rajatyadav0401@gmail.com' && request.auth.token.email_verified == true)
      );
    }

    match /users/{userId} {
      allow get: if isOwner(userId) || isAdmin();
      allow list: if isAdmin();
      allow create: if isOwner(userId) || isAdmin();
      allow update: if isOwner(userId) || isAdmin();
      allow delete: if isAdmin();
    }

    match /admins/{adminUid} {
      allow get: if isOwner(adminUid) || isAdmin();
      allow list, create, delete: if isAdmin();
    }

    match /expenses/{expenseId} {
      allow get, delete: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
      allow list: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if isSignedIn() && request.resource.data.userId == request.auth.uid;
      allow update: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
    }

    match /budgets/{budgetId} {
      allow get, delete: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
      allow list: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if isSignedIn() && request.resource.data.userId == request.auth.uid;
      allow update: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
    }

    match /goals/{goalId} {
      allow get, delete: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
      allow list: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if isSignedIn() && request.resource.data.userId == request.auth.uid;
      allow update: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
    }

    match /bookings/{bookingId} {
      allow get, delete: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
      allow list: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
      allow create: if isSignedIn() && request.resource.data.userId == request.auth.uid;
      allow update: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin());
    }

    match /systemSettings/{settingId} {
      allow get: if isSignedIn();
      allow create, update: if isAdmin();
    }

    match /securitySettings/{settingId} {
      allow get, list, create, update: if isAdmin();
    }

    match /auditLogs/{logId} {
      allow get, list, create: if isAdmin();
    }
  }
}`;

interface FirestoreRulesNoticeProps {
  userEmail: string | null | undefined;
}

export function FirestoreRulesNotice({ userEmail }: FirestoreRulesNoticeProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(RECOMMENDED_RULES);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 3000);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 mb-6">
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div className="flex items-center gap-2 text-amber-900">
            <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
            <h2 className="text-base font-semibold">
              Publish Firestore Rules in Firebase Project &ldquo;{FIREBASE_PROJECT_ID}&rdquo;
            </h2>
          </div>
          <p className="text-sm text-amber-900/90 leading-relaxed">
            You are signed in as <span className="font-mono font-medium">{userEmail}</span>, but
            Cloud Firestore on <span className="font-mono font-medium">{FIREBASE_PROJECT_ID}</span>{' '}
            is currently denying read/write requests. Copy the security rules below and publish
            them in your Firebase Console under{' '}
            <span className="font-medium">Firestore Database → Rules</span>, then click Retry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-amber-950 bg-white border border-amber-300 hover:bg-amber-100 rounded-lg transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Rules Copied' : 'Copy Firestore Rules'}
          </button>
          <a
            href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/firestore/rules`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-amber-800 hover:bg-amber-900 rounded-lg transition-colors whitespace-nowrap"
          >
            Open Firebase Rules
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}
