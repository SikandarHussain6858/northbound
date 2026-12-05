import React from 'react';
import { CalendarCheck, Receipt, Ticket } from 'lucide-react';

export const BookingSteps: React.FC = () => {
  const steps = [
    {
      id: 1,
      title: 'Pick your departure & reserve seats',
      description:
        'Choose a live trip, fill in your CNIC and pickup point in Islamabad, and get an instant NB-YYYY-XXXX booking reference.',
      icon: CalendarCheck
    },
    {
      id: 2,
      title: 'Transfer via IBFT & upload receipt',
      description:
        'Send your deposit using the bank details in your confirmation email and upload the receipt screenshot right on the confirmation screen.',
      icon: Receipt
    },
    {
      id: 3,
      title: 'Get your Boarding Pass & WhatsApp group',
      description:
        'Once verified, your Digital Boarding Pass and trip WhatsApp group link unlock automatically in Track Booking.',
      icon: Ticket
    }
  ];

  return (
    <section
      id="booking-steps"
      className="w-full max-w-[1240px] mx-auto py-16 lg:py-24 px-6 sm:px-8 border-b border-slate-100"
    >
      <div className="max-w-xl mb-12">
        <h2 className="font-volkhov font-bold text-3xl sm:text-4xl text-[#0F162A]">
          How booking works
        </h2>
        <p className="mt-2 text-sm sm:text-base text-[#475569]">
          No endless WhatsApp back-and-forth. Three straightforward steps from seat selection to departure day.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {steps.map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.id} className="space-y-4">
              <div className="w-11 h-11 rounded-2xl bg-[#0F162A] text-white flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-volkhov font-bold text-lg text-[#0F162A]">
                {step.id}. {step.title}
              </h3>
              <p className="text-sm text-[#475569] leading-relaxed">
                {step.description}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
};
