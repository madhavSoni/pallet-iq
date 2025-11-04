'use client';

import { useState, useEffect } from 'react';
import EmailGate from './components/EmailGate';
import FileUpload from './components/FileUpload';
import AnalysisResults from './components/AnalysisResults';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import API from './lib/api';

export default function Home() {
  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('upload');

  useEffect(() => {
    // Check if email is already stored
    const storedEmail = typeof window !== 'undefined' ? localStorage.getItem('userEmail') : null;
    if (storedEmail) {
      setEmail(storedEmail);
    }
  }, []);

  const handleEmailRegistered = (registeredEmail: string) => {
    setEmail(registeredEmail);
  };

  const handleFileSelect = async (file: File) => {
    setLoading(true);
    setError('');
    setResults(null);

    try {
      const data = await API.processAnalysis(file);
      setResults(data);
    } catch (err: any) {
      setError(err.message || 'Failed to process file');
    } finally {
      setLoading(false);
    }
  };

  if (!email) {
    return <EmailGate onEmailRegistered={handleEmailRegistered} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />
      
      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <Header />
        
        {/* Content Area */}
        <main className="flex-1 p-8">
          {!results && (
            <div className="mb-8">
              <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900">BuyWander Standard Analysis</h1>
                <p className="text-gray-600 mt-2">Upload your manifest CSV file to analyze</p>
              </div>
              <FileUpload onFileSelect={handleFileSelect} loading={loading} />
              {error && (
                <div className="mt-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
                  {error}
                </div>
              )}
            </div>
          )}

          {results && (
            <div>
              <div className="mb-6 flex justify-between items-center">
                <h1 className="text-3xl font-bold text-gray-900">BuyWander Standard Analysis</h1>
                <button
                  onClick={() => {
                    setResults(null);
                    setError('');
                  }}
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                >
                  Upload New File
                </button>
              </div>
              <AnalysisResults data={results} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

