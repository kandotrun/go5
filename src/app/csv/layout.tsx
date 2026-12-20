import type {Metadata} from 'next';

export const metadata: Metadata = {
    title: 'CSV Viewer | 🧪Go5 Lab.',
    description: '🧪We are an organization that develops a variety of web applications.',
};

type CsvLayoutProps = {
    children: React.ReactNode;
};

export default function CsvLayout({children}: CsvLayoutProps) {
    return <>{children}</>;
}
