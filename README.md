# Next.js Authentication with Firebase

A modern authentication application built with Next.js 16, TypeScript, Shadcn UI, and Firebase Authentication.

## Features

- ✅ Next.js 16 with App Router
- ✅ TypeScript
- ✅ Shadcn UI components
- ✅ Firebase Authentication (Email/Password)
- ✅ Mistral AI integration
- ✅ Protected routes
- ✅ Login and Registration pages
- ✅ Dashboard page
- ✅ AI Chat page with Mistral
- ✅ Responsive design

## Getting Started

### Prerequisites

- Node.js 18+ installed
- A Firebase project set up
- A Mistral AI API key (get it from [Mistral AI](https://console.mistral.ai/))

### Installation

1. Install dependencies:

```bash
npm install
```

2. Set up Firebase:

   - Go to [Firebase Console](https://console.firebase.google.com/)
   - Create a new project or use an existing one
   - Enable Authentication > Email/Password sign-in method
   - Go to Project Settings > General
   - Copy your Firebase configuration

3. Create a `.env.local` file in the root directory:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key_here
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id

# Mistral AI Configuration
MISTRAL_API_KEY=your_mistral_api_key_here
```

4. Run the development server:

```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
├── app/
│   ├── api/
│   │   ├── chat/       # Mistral AI chat API route
│   │   └── generate/   # Mistral AI generate API route
│   ├── ai-chat/        # AI Chat page with Mistral
│   ├── dashboard/      # Protected dashboard page
│   ├── login/          # Login page
│   ├── register/       # Registration page
│   ├── logout/         # Logout page
│   ├── layout.tsx      # Root layout
│   ├── page.tsx        # Home page
│   └── globals.css     # Global styles
├── components/
│   └── ui/             # Shadcn UI components
├── lib/
│   ├── firebase/       # Firebase configuration and auth functions
│   ├── mistral/        # Mistral AI configuration
│   └── utils.ts        # Utility functions
└── package.json
```

## Usage

### Authentication Flow

1. **Registration**: Navigate to `/register` to create a new account
2. **Login**: Navigate to `/login` to sign in with your credentials
3. **Dashboard**: Access `/dashboard` after logging in (protected route)
4. **AI Chat**: Access `/ai-chat` to interact with Mistral AI (protected route)
5. **Logout**: Click logout to sign out

### Protected Routes

The app automatically redirects unauthenticated users to the login page. The `useAuth` hook provides the current user state and loading status.

### Mistral AI Integration

The project includes Mistral AI integration using the [Vercel AI SDK](https://ai-sdk.dev/providers/ai-sdk-providers/mistral). You can:

- Use the `/ai-chat` page to interact with Mistral AI models
- Call the `/api/generate` endpoint for text generation
- Call the `/api/chat` endpoint for streaming chat responses
- Use the `mistralModel` from `@/lib/mistral/config` in your components

**Available Models:**
- `mistral-large-latest` (default)
- `mistral-medium-latest`
- `mistral-small-latest`
- `pixtral-large-latest`
- `ministral-3b-latest`
- `ministral-8b-latest`

## Technologies Used

- [Next.js 16](https://nextjs.org/)
- [React 19](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Firebase](https://firebase.google.com/)
- [Mistral AI](https://mistral.ai/)
- [Vercel AI SDK](https://ai-sdk.dev/)
- [Shadcn UI](https://ui.shadcn.com/)
- [Tailwind CSS](https://tailwindcss.com/)

## License

MIT
