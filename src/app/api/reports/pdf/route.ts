import { NextResponse } from 'next/server';
import { renderToStream } from '@react-pdf/renderer';
import React from 'react';
import OfficialReportDocument from '@/app/operator/reports/OfficialReportDocument';
import { generateReportAction, exportReportAction, ReportFilters } from '@/app/operator/reports/actions';
import { getSession } from '@/lib/auth';
import { query } from '@/lib/db';

export const runtime = 'nodejs';
export const maxDuration = 60; // Max allowed for Vercel Hobby, helps with large PDF generation

function nodeStreamToWebStream(nodeStream: NodeJS.ReadableStream): ReadableStream {
  return new ReadableStream({
    start(controller) {
      nodeStream.on('data', (chunk) => {
        controller.enqueue(new Uint8Array(chunk));
      });
      nodeStream.on('end', () => {
        controller.close();
      });
      nodeStream.on('error', (err) => {
        controller.error(err);
      });
    }
  });
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    const body = await request.json();
    const { filters, filterNames } = body as { filters: ReportFilters, filterNames: any };

    if (session.role === "convenor" && session.samithi_id) {
      // Fetch the actual Samithi name to enforce it on the PDF header, ignoring tampered client input
      const samithiRes = await query(`SELECT name FROM samithis WHERE id = $1`, [session.samithi_id]);
      if (samithiRes.length > 0) {
        filterNames.samithis = [samithiRes[0].name];
      }
    }

    // Get summary and breakdowns (we don't care about the details array here, so limit = 1)
    const reportData = await generateReportAction(filters, 1, 1);
    
    // Get full unpaginated details
    const fullDetails = await exportReportAction(filters);

    if (!reportData.success) {
      throw new Error("Failed to fetch report summary");
    }

    const fieldDefinitions = await query(`SELECT * FROM field_definitions ORDER BY sort_order`);

    const fullData = {
      summary: reportData.summary,
      breakdowns: reportData.breakdowns,
      details: fullDetails || [],
      fieldDefinitions
    };

    // Render PDF to a Node stream
    const pdfStream = await renderToStream(
      React.createElement(OfficialReportDocument, {
        data: fullData,
        filters,
        filterNames
      }) as any
    );

    // Convert to Web Stream for Next.js Response
    const webStream = nodeStreamToWebStream(pdfStream);

    return new NextResponse(webStream, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="Official_Activity_Report.pdf"',
      },
    });
  } catch (error: any) {
    if (error?.digest?.startsWith('NEXT_REDIRECT')) {
      throw error;
    }
    console.error("PDF Generation Error:", error);
    return NextResponse.json({ error: 'Failed to generate PDF' }, { status: 500 });
  }
}
