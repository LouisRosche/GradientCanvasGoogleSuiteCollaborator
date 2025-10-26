import { google, sheets_v4 } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { SheetRow } from '../types';

export class GoogleSheetsService {
  private oauth2Client: OAuth2Client;

  constructor(accessToken: string, refreshToken: string) {
    this.oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI
    );

    this.oauth2Client.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
  }

  /**
   * Get all data from a specific sheet
   */
  async getSheetData(spreadsheetId: string, sheetName: string): Promise<SheetRow[]> {
    const sheets = google.sheets({ version: 'v4', auth: this.oauth2Client });

    try {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `${sheetName}!A:ZZ`, // Get all columns
      });

      const rows = response.data.values;
      if (!rows || rows.length === 0) {
        return [];
      }

      // First row is headers
      const headers = rows[0];
      const dataRows = rows.slice(1);

      // Convert to array of objects
      return dataRows.map(row => {
        const rowData: SheetRow = {};
        headers.forEach((header, index) => {
          rowData[header] = row[index] || '';
        });
        return rowData;
      });
    } catch (error: any) {
      console.error('Error fetching sheet data:', error.message);
      throw new Error(`Failed to fetch sheet data: ${error.message}`);
    }
  }

  /**
   * Get data from a specific range
   */
  async getSheetRange(spreadsheetId: string, range: string): Promise<any[][]> {
    const sheets = google.sheets({ version: 'v4', auth: this.oauth2Client });

    try {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range,
      });

      return response.data.values || [];
    } catch (error: any) {
      console.error('Error fetching sheet range:', error.message);
      throw new Error(`Failed to fetch sheet range: ${error.message}`);
    }
  }

  /**
   * List all sheets in a spreadsheet
   */
  async listSheets(spreadsheetId: string): Promise<string[]> {
    const sheets = google.sheets({ version: 'v4', auth: this.oauth2Client });

    try {
      const response = await sheets.spreadsheets.get({
        spreadsheetId,
      });

      return response.data.sheets?.map(sheet => sheet.properties?.title || '') || [];
    } catch (error: any) {
      console.error('Error listing sheets:', error.message);
      throw new Error(`Failed to list sheets: ${error.message}`);
    }
  }

  /**
   * Get spreadsheet metadata
   */
  async getSpreadsheetInfo(spreadsheetId: string): Promise<sheets_v4.Schema$Spreadsheet> {
    const sheets = google.sheets({ version: 'v4', auth: this.oauth2Client });

    try {
      const response = await sheets.spreadsheets.get({
        spreadsheetId,
      });

      return response.data;
    } catch (error: any) {
      console.error('Error fetching spreadsheet info:', error.message);
      throw new Error(`Failed to fetch spreadsheet info: ${error.message}`);
    }
  }

  /**
   * Watch for changes in a spreadsheet (requires webhook setup)
   */
  async watchSpreadsheet(spreadsheetId: string, webhookUrl: string): Promise<void> {
    // Note: Google Sheets API doesn't have native webhooks
    // This would typically be implemented using Google Drive API watch
    const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

    try {
      await drive.files.watch({
        fileId: spreadsheetId,
        requestBody: {
          id: `watch-${spreadsheetId}`,
          type: 'web_hook',
          address: webhookUrl,
        },
      });
    } catch (error: any) {
      console.error('Error setting up watch:', error.message);
      throw new Error(`Failed to watch spreadsheet: ${error.message}`);
    }
  }
}
