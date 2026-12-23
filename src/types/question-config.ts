export type MatchingPairConfig = {
  id: string;
  leftId: string;
  rightId: string;
  leftText: string;
  rightText: string;
  order: number;
};

export type MatchingQuestionConfig = {
  pairs: MatchingPairConfig[];
};

export type FillBlankConfig = {
  id: string;
  position: number;
  answers: string[];
  alternatives?: string[];
  caseSensitive?: boolean;
  placeholder?: string;
};

export type FillBlanksQuestionConfig = {
  blanks: FillBlankConfig[];
};

export type ShortTextQuestionConfig = {
  acceptedAnswers: string[];
  caseSensitive?: boolean;
  maxLength?: number;
};

export type NumericQuestionConfig = {
  correctValue: number;
  tolerance: number;
  toleranceType: 'ABSOLUTE';
};

export type FileUploadQuestionConfig = {
  acceptedMimeTypes?: string[];
  acceptedExtensions?: string[];
  maxFiles?: number;
  maxSizeBytes?: number;
  instructions?: string;
};

export type FileUploadAnswerFile = {
  assetId: string;
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
};

export const BLANK_MARKER = '[blank]';