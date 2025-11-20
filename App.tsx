import React, { useState, useEffect } from 'react';
import { Landing } from './components/Landing';
import { ChatInterface } from './components/ChatInterface';
import { BookPreview } from './components/BookPreview';
import { generateBookOutline, generateChapterContent } from './services/geminiService';
import {
  AppState,
  ChatStep,
  Message,
  MessageSender,
  UserProfile,
  BookPreferences,
  BookStructure,
  FullBookContent,
} from './types';
import { PenTool, Mail, Phone, MessageSquare, X, BookOpen } from 'lucide-react';

const INITIAL_MESSAGE: Message = {
  id: 'init-1',
  text: "Hi 👋 I’m the Venea Writer Assistant. I’ll help you create your complete 100-page book. Let’s begin! \n\nFirst, what is your full name?",
  sender: MessageSender.BOT,
  timestamp: new Date(),
};

function App() {
  const [appState, setAppState] = useState<AppState>(AppState.LANDING);
  const [chatStep, setChatStep] = useState<ChatStep>(ChatStep.NAME);
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const [isTyping, setIsTyping] = useState(false);
  const [generationProgress, setGenerationProgress] = useState('');

  // Mobile UX State
  const [showMobileChat, setShowMobileChat] = useState(true);

  // Data Stores
  const [userProfile, setUserProfile] = useState<UserProfile>({ name: '', email: '', mobile: '' });
  const [bookPrefs, setBookPrefs] = useState<BookPreferences>({
    genre: '', theme: '', audience: '', tone: '', language: '', specialRequests: ''
  });
  const [outline, setOutline] = useState<BookStructure | null>(null);
  const [fullContent, setFullContent] = useState<FullBookContent | null>(null);

  // Helper to add messages
  const addMessage = (text: string, sender: MessageSender, isError = false) => {
    setMessages(prev => [
      ...prev,
      { id: Date.now().toString(), text, sender, timestamp: new Date(), isError }
    ]);
  };

  // --- CHAT FLOW LOGIC ---
  const handleUserMessage = async (text: string) => {
    addMessage(text, MessageSender.USER);
    setIsTyping(true);

    // Artificial delay for better UX
    setTimeout(() => {
      processUserResponse(text);
    }, 600);
  };

  const processUserResponse = async (text: string) => {
    try {
      switch (chatStep) {
        case ChatStep.NAME:
          setUserProfile(prev => ({ ...prev, name: text }));
          addMessage(`Nice to meet you, ${text}. What is your email address?`, MessageSender.BOT);
          setChatStep(ChatStep.EMAIL);
          break;

        case ChatStep.EMAIL:
          if (!text.includes('@')) {
            addMessage("That doesn't look like a valid email. Please try again.", MessageSender.BOT, true);
            break;
          }
          setUserProfile(prev => ({ ...prev, email: text }));
          addMessage("Got it. What is your mobile number with country code?", MessageSender.BOT);
          setChatStep(ChatStep.PHONE);
          break;

        case ChatStep.PHONE:
          setUserProfile(prev => ({ ...prev, mobile: text }));
          setAppState(AppState.CHATTING_PREFS);
          addMessage("Great! Now let's talk about your book.\n\nWhat type of book would you like to write? (e.g., mystery, romance, self-help, business, fantasy, etc.)", MessageSender.BOT);
          setChatStep(ChatStep.GENRE);
          break;

        case ChatStep.GENRE:
          setBookPrefs(prev => ({ ...prev, genre: text }));
          addMessage("Interesting choice! What is the main topic or message of your book?", MessageSender.BOT);
          setChatStep(ChatStep.THEME);
          break;

        case ChatStep.THEME:
          setBookPrefs(prev => ({ ...prev, theme: text }));
          addMessage("And who is your target audience? (e.g., teens, adults, beginners, professionals)", MessageSender.BOT);
          setChatStep(ChatStep.AUDIENCE);
          break;

        case ChatStep.AUDIENCE:
          setBookPrefs(prev => ({ ...prev, audience: text }));
          addMessage("What tone should the book have? (e.g., friendly, inspirational, dramatic, humorous)", MessageSender.BOT);
          setChatStep(ChatStep.TONE);
          break;

        case ChatStep.TONE:
          setBookPrefs(prev => ({ ...prev, tone: text }));
          addMessage("Which language should your book be written in?", MessageSender.BOT);
          setChatStep(ChatStep.LANGUAGE);
          break;

        case ChatStep.LANGUAGE:
          setBookPrefs(prev => ({ ...prev, language: text }));
          addMessage("Any special instructions or features you want included? (Or type 'None')", MessageSender.BOT);
          setChatStep(ChatStep.SPECIAL);
          break;

        case ChatStep.SPECIAL:
          const updatedPrefs = { ...bookPrefs, specialRequests: text };
          setBookPrefs(updatedPrefs);
          setAppState(AppState.GENERATING_OUTLINE);
          addMessage("Thanks! I'm analyzing your answers and generating a detailed 100-page book outline. This may take a few seconds...", MessageSender.BOT);
          
          // Pass current profile and updated prefs explicitly to avoid closure staleness
          await performOutlineGeneration(userProfile, updatedPrefs);
          break;

        case ChatStep.CONFIRM_OUTLINE:
            if (text.toUpperCase() === 'YES') {
                setAppState(AppState.GENERATING_BOOK);
                addMessage("Fantastic! Starting the full writing process. I will now write approximately 25,000-30,000 words. Please do not close this tab while I write.", MessageSender.BOT);
                setChatStep(ChatStep.FINISHED); 
                setShowMobileChat(false); // Auto-hide chat so they can see progress
                performFullBookGeneration();
            } else {
                 addMessage("Okay, let's pause. You can describe what you want to change, but for this demo, please refresh to restart the process if you need major changes.", MessageSender.BOT);
            }
            break;
        
        case ChatStep.FINISHED:
            addMessage("The book is already generated! You can download it using the buttons on the right.", MessageSender.BOT);
            break;

        default:
          addMessage("I'm not sure what to do next. Please refresh the page.", MessageSender.BOT, true);
      }
    } catch (error) {
      console.error(error);
      addMessage("An error occurred while processing. Please try again.", MessageSender.BOT, true);
    } finally {
      // Only turn off typing if we aren't in a long running process that we want to indicate
      if (chatStep !== ChatStep.SPECIAL && chatStep !== ChatStep.CONFIRM_OUTLINE) {
        setIsTyping(false);
      }
    }
  };

  // --- API ACTIONS ---

  const performOutlineGeneration = async (currentProfile: UserProfile, currentPrefs: BookPreferences) => {
    try {
      const generatedOutline = await generateBookOutline(currentProfile, currentPrefs);
      setOutline(generatedOutline);
      
      // Initialize full content structure
      setFullContent({
          ...generatedOutline,
          content: {}
      });

      setAppState(AppState.REVIEW_OUTLINE);
      setChatStep(ChatStep.CONFIRM_OUTLINE);
      setShowMobileChat(false); // Auto-switch to preview on mobile so user sees the outline
      
      // Support message
      const supportMsg = `Great! I've designed a structure with ${generatedOutline.chapters.length} detailed chapters to reach our 100-page target.\n\nReview the outline. If you're ready to let me write the full content, open the chat and type **YES**.`;
      
      addMessage(supportMsg, MessageSender.BOT);
    } catch (error) {
        console.error("Outline generation failed:", error);
        addMessage("I had trouble generating the outline. It might be due to high traffic. Please type your special request again to retry.", MessageSender.BOT, true);
        // Reset state so user isn't stuck on loading screen
        setAppState(AppState.CHATTING_PREFS); 
        setChatStep(ChatStep.SPECIAL); // Retry step
    } finally {
        setIsTyping(false);
    }
  };

  const performFullBookGeneration = async () => {
      if (!outline) return;
      
      const chapters = outline.chapters;

      // Process chapters sequentially
      for (let i = 0; i < chapters.length; i++) {
        const chapter = chapters[i];
        setGenerationProgress(`Writing Chapter ${chapter.chapterNumber} of ${chapters.length}: "${chapter.title}"...`);
        
        try {
            // Generate chapter content with internal retries
            const content = await generateChapterContent(
                chapter.chapterNumber,
                chapter.title,
                chapter.summary,
                outline,
                bookPrefs
            );
            
            // Update state incrementally
            setFullContent(prev => prev ? ({
                ...prev,
                content: { ...prev.content, [chapter.chapterNumber]: content }
            }) : null);

        } catch (err) {
            console.error(`Failed to write Chapter ${chapter.chapterNumber}`, err);
            // If a chapter fails completely, insert a placeholder so the book doesn't break
            setFullContent(prev => prev ? ({
                ...prev,
                content: { ...prev.content, [chapter.chapterNumber]: `[System Error: Unable to generate Chapter ${chapter.chapterNumber}. Please try regenerating later.]` }
            }) : null);
        }
        
        // Small delay to prevent rate limiting and let UI update
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      setAppState(AppState.BOOK_COMPLETE);
      setGenerationProgress('');
      addMessage("Success! Your 100-page book is complete. You can read it in the preview panel, copy the text, or download it as a DOC/PDF file.", MessageSender.BOT);
      setIsTyping(false);
  };


  if (appState === AppState.LANDING) {
    return <Landing onStart={() => setAppState(AppState.CHATTING_DETAILS)} />;
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-6 flex-shrink-0 z-20 print:hidden">
         <div className="flex items-center gap-2">
          <div className="bg-venea-600 p-1.5 rounded-md">
            <PenTool className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight text-gray-900">Venea Writer</span>
        </div>
        
        <div className="flex items-center gap-4">
            {/* Desktop Email */}
            <div className="hidden md:flex items-center gap-1 text-sm text-gray-500 hover:text-venea-600 cursor-pointer">
                <Mail className="w-4 h-4" /> support@venea.ai
            </div>

            {/* Mobile Chat Toggle - IMPROVED with Text Label */}
            <button 
                onClick={() => setShowMobileChat(!showMobileChat)}
                className="md:hidden flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-full text-sm font-medium shadow-md active:scale-95 transition-transform hover:bg-gray-800"
                aria-label={showMobileChat ? "View Book" : "Open Chat"}
            >
                {showMobileChat ? (
                    <>
                        <BookOpen className="w-4 h-4" />
                        <span>View Book</span>
                    </>
                ) : (
                    <>
                        <MessageSquare className="w-4 h-4" />
                        <span>Open Chat</span>
                    </>
                )}
            </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex flex-1 overflow-hidden relative">
        
        {/* Preview Area (Left/Center) */}
        {/* Logic: On mobile, hide if showMobileChat is true. On Desktop, always show. */}
        <div className={`flex-1 overflow-hidden bg-gray-50 transition-all duration-300 relative 
            ${showMobileChat ? 'hidden md:block' : 'block w-full'}
        `}>
           <BookPreview 
             outline={outline} 
             fullContent={fullContent}
             isGenerating={appState === AppState.GENERATING_BOOK || appState === AppState.GENERATING_OUTLINE}
             progress={appState === AppState.GENERATING_OUTLINE ? "Creating your book structure..." : generationProgress}
             isComplete={appState === AppState.BOOK_COMPLETE}
           />
        </div>

        {/* Chat Area (Right Side) */}
        {/* Logic: On mobile, hide if showMobileChat is false. On Desktop, always show. */}
        <div className={`
            md:w-[400px] lg:w-[450px] flex-shrink-0 h-full transition-all duration-300 z-10 shadow-2xl bg-white border-l border-gray-200
            ${showMobileChat ? 'w-full flex' : 'hidden md:flex'}
        `}>
           <ChatInterface 
             messages={messages} 
             onSendMessage={handleUserMessage} 
             isTyping={isTyping}
           />
        </div>

      </div>
    </div>
  );
}

export default App;