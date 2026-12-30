import { Check, ArrowRight } from "lucide-react";

const NextReportPreview = () => {
  return (
    <div className="bg-white rounded-2xl shadow-lg p-8 sm:p-12 flex flex-col items-center text-center max-w-2xl mx-auto">
      <div className="flex items-center gap-2 text-sm font-semibold text-green-700 bg-green-50 border border-green-200 rounded-full px-4 py-1.5 mb-8">
        <Check className="w-4 h-4" strokeWidth={3} />
        Report signed for Arjun Nair
      </div>

      <div className="text-sm text-slate-500 mb-4">
        Moving to the next person
      </div>

      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center text-2xl font-semibold mb-4">
        PS
      </div>

      <div className="text-xl sm:text-2xl font-bold text-slate-800 break-words">
        Priya Sharma
      </div>
      <div className="text-sm text-slate-500 capitalize mt-1 break-words">
        Frontend developer · Engineering
      </div>

      <div className="mt-3 inline-block px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">
        Waiting for signature
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mt-8 w-full sm:w-auto">
        <button
          type="button"
          className="px-6 py-3 rounded-xl text-sm font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          Back to all employees
        </button>
        <button
          type="button"
          className="px-8 py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-green-500 to-emerald-600 shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2"
        >
          Proceed to next report
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default NextReportPreview;
