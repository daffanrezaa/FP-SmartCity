import { Suspense } from "react";
import Image from "next/image";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col lg:grid lg:grid-cols-2">
      {/* Coastal photo: full-height left half on desktop, short banner on mobile. */}
      <div className="relative h-44 shrink-0 overflow-hidden sm:h-56 lg:h-auto">
        <Image
          src="/images/login-pesisir.jpg"
          alt="Perahu nelayan di tepi pantai berpasir dengan deretan pohon kelapa"
          fill
          priority
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover object-[35%_62%]"
        />
        {/* Brand sits on the photo; a soft top shade keeps the white name readable over the sky. */}
        <div aria-hidden className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0C1E33]/45 to-transparent" />
        <div className="absolute top-5 left-5 flex items-center gap-3 sm:top-8 sm:left-8">
          <BrandLogo size="lg" />
          <h1 className="font-heading text-[20px] leading-6 font-bold tracking-[-0.01em] text-white drop-shadow-sm sm:text-[22px]">
            Pantau Pesisir
          </h1>
        </div>
      </div>

      <div className="flex-1 px-4 pb-8 sm:px-8 lg:grid lg:place-items-center lg:p-8">
        <div className="relative z-10 mx-auto -mt-10 w-full max-w-[440px] lg:mt-0">
          {/* useSearchParams (?next=) requires a Suspense boundary. */}
          <Suspense fallback={<div className="h-[560px] rounded-2xl bg-white shadow-float" />}>
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </main>
  );
}
