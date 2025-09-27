import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Search, Zap, Shield, Globe } from "lucide-react";

export default async function HomePage() {
  const session = await auth();

  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <div className="container mx-auto px-4 py-20">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-5xl font-bold mb-6">
              Find the Perfect Domain Name
            </h1>
            <p className="text-xl text-gray-600 dark:text-gray-400 mb-8">
              AI-powered domain generation with real-time availability checking.
              Never run out of creative domain ideas again.
            </p>
            <div className="flex gap-4 justify-center">
              <Button asChild size="lg">
                <Link href="/register">Get Started Free</Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/login">Sign In</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <h2 className="text-3xl font-bold text-center mb-12">
            Why Choose Domain Name Finder?
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 text-blue-500">
                <Zap className="w-full h-full" />
              </div>
              <h3 className="text-xl font-semibold mb-2">
                AI-Powered Generation
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Uses advanced AI to generate creative, relevant domain names
                based on your business description.
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 text-green-500">
                <Search className="w-full h-full" />
              </div>
              <h3 className="text-xl font-semibold mb-2">
                Real-Time Availability
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Instantly check domain availability across multiple TLDs with
                accurate, up-to-date results.
              </p>
            </div>
            <div className="text-center">
              <div className="w-12 h-12 mx-auto mb-4 text-purple-500">
                <Shield className="w-full h-full" />
              </div>
              <h3 className="text-xl font-semibold mb-2">
                Secure & Private
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                Your searches are private and secure. Export results in
                multiple formats for easy sharing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-gray-50 dark:bg-gray-900 py-20">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-3xl font-bold mb-4">
            Ready to Find Your Domain?
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-400 mb-8">
            Join thousands of users finding perfect domain names every day.
          </p>
          <Button asChild size="lg">
            <Link href="/register">
              <Globe className="mr-2 h-5 w-5" />
              Start Your Search
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}