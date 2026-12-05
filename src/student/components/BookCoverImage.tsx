import React, { useMemo, useState } from 'react';
import { createAcademicCoverSvg } from '../../utils/coverGenerator';

interface BookCoverImageProps {
  coverUrl?: string;
  title: string;
  author: string;
  publisher?: string;
  category?: string | null;
  className?: string;
}

export const BookCoverImage: React.FC<BookCoverImageProps> = ({
  coverUrl,
  title,
  author,
  publisher = 'University Library',
  category = 'Academic',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  const fallbackSvg = useMemo(
    () =>
      createAcademicCoverSvg({
        title,
        author: author || 'Academic Author',
        publisher: publisher || 'University Library',
        category: category || 'Academic',
        primaryColor: '#0f1b3d',
        accentColor: '#4f46e5',
      }),
    [title, author, publisher, category]
  );

  const src = coverUrl && !imgError ? coverUrl : fallbackSvg;

  return (
    <img
      src={src}
      alt={title}
      onError={() => setImgError(true)}
      className={className}
    />
  );
};
