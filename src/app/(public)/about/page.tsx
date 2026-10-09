import React from 'react'
import { Metadata } from 'next'
import { Award, BookOpen, Building2, Code2, ShieldCheck, Sparkles } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'About PropNexa — Academic Engineering Project',
  description: 'Smart Property Management System with ML-Based Tenant Verification — Final Year B.E. Computer Science Capstone.',
}

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 w-full py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <Badge variant="mint" className="gap-1">
              <Award className="w-4 h-4 text-[#10B981]" /> Final Year Engineering Project
            </Badge>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F2D4A]">
              About PropNexa
            </h1>
            <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
              Smart Property Management System with ML-Based Tenant Verification is a capstone project for the Bachelor of Engineering (B.E.) in Computer Science and Engineering degree.
            </p>
          </div>

          {/* Academic Details Card */}
          <Card className="border-[#0F2D4A]/20">
            <CardHeader className="bg-[#0F2D4A] text-white rounded-t-xl">
              <CardTitle className="text-white text-lg flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#10B981]" /> Academic Project Identity
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4 text-xs text-gray-700">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <span className="text-gray-400 font-semibold block uppercase text-[10px]">Project Name</span>
                  <span className="font-bold text-base text-[#0F2D4A]">PropNexa</span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block uppercase text-[10px]">Full Academic Title</span>
                  <span className="font-bold text-sm text-[#0F2D4A]">Smart Property Management System with ML-Based Tenant Verification</span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block uppercase text-[10px]">Degree Program</span>
                  <span className="font-bold text-sm text-[#0F2D4A]">B.E. Computer Science and Engineering</span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block uppercase text-[10px]">Core Architecture</span>
                  <span className="font-bold text-sm text-[#0F2D4A]">Next.js App Router, Supabase PostgreSQL, Python FastAPI ML Microservice</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Technical Innovation Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardHeader>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#10B981] flex items-center justify-center font-bold mb-2">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <CardTitle className="text-base">5-Tier Title Evidence Audit</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-gray-600">
                Validates owner document uploads (Patta, EC, Sale Deeds) with OCR text extraction and administrative moderation.
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F2D4A] flex items-center justify-center font-bold mb-2">
                  <Code2 className="w-5 h-5" />
                </div>
                <CardTitle className="text-base">Python FastAPI ML Service</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-gray-600">
                Executes scikit-learn ML regression for rent price estimation and explainable non-discriminatory tenant suitability scoring.
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold mb-2">
                  <Building2 className="w-5 h-5" />
                </div>
                <CardTitle className="text-base">Row Level Security (RLS)</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-gray-600">
                PostgreSQL security policies guarantee private document isolation for property deeds and tenant income proof.
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
