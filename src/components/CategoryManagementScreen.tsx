import React, { useState } from 'react';
import { BookOpen, Edit2, FolderPlus, Layers, Trash2, X } from 'lucide-react';
import { Book, CategoryItem } from '../types/library';

interface CategoryManagementScreenProps {
  categories: CategoryItem[];
  books: Book[];
  onAddCategory: (cat: Omit<CategoryItem, 'id' | 'createdAt'>) => void;
  onUpdateCategory: (cat: CategoryItem) => void;
  onDeleteCategory: (catId: string) => void;
}

const COLOR_PRESETS = [
  '#4F46E5',
  '#1D4ED8',
  '#0F766E',
  '#0369A1',
  '#4338CA',
  '#334155',
  '#6366F1',
  '#1E40AF',
];

export const CategoryManagementScreen: React.FC<CategoryManagementScreenProps> = ({
  categories,
  books,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}) => {
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<CategoryItem | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLOR_PRESETS[0]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setName('');
    setCode('');
    setDescription('');
    setColor(COLOR_PRESETS[0]);
    setShowFormModal(true);
  };

  const openEditModal = (cat: CategoryItem) => {
    setEditingCategory(cat);
    setName(cat.name);
    setCode(cat.code);
    setDescription(cat.description);
    setColor(cat.color);
    setShowFormModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) return;

    if (editingCategory) {
      onUpdateCategory({
        ...editingCategory,
        name: name.trim(),
        code: code.trim().toUpperCase(),
        description: description.trim() || 'Academic subject discipline',
        color,
      });
    } else {
      onAddCategory({
        name: name.trim(),
        code: code.trim().toUpperCase(),
        description: description.trim() || 'Academic subject discipline',
        color,
      });
    }
    setShowFormModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600" />
            Academic Subject Categories ({categories.length})
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Categories govern automatic subject classification during SmartLib AI book scanning.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#1e3a8a] to-[#4f46e5] hover:from-[#172554] hover:to-[#4338ca] text-white text-xs sm:text-sm font-semibold shadow-md shadow-indigo-600/20 transition cursor-pointer shrink-0"
        >
          <FolderPlus className="w-4 h-4" />
          Add Academic Category
        </button>
      </div>

      {/* Category Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {categories.map((cat) => {
          const catBooks = books.filter((b) => b.category === cat.name);
          const totalCopies = catBooks.reduce((s, b) => s + b.copies.length, 0);
          const availCopies = catBooks.reduce(
            (s, b) => s + b.copies.filter((c) => c.status === 'Available').length,
            0
          );

          return (
            <div
              key={cat.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-display font-bold text-xs shadow-sm shrink-0"
                      style={{ backgroundColor: cat.color }}
                    >
                      {cat.code.slice(0, 4)}
                    </div>
                    <div>
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {cat.name}
                      </h3>
                      <span className="text-[11px] font-medium text-slate-400">
                        Discipline Code: {cat.code}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(cat)}
                      title="Edit category"
                      className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingCategory(cat)}
                      title="Delete category"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-600 leading-relaxed min-h-[36px]">
                  {cat.description}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                  {catBooks.length} {catBooks.length === 1 ? 'Title' : 'Titles'}
                </span>
                <span className="text-slate-500">
                  <span className="font-semibold text-emerald-600">{availCopies}</span> / {totalCopies} copies available
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Category Modal */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {editingCategory ? 'Edit Academic Category' : 'Add Academic Category'}
              </h3>
              <button
                type="button"
                onClick={() => setShowFormModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Biotechnology"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="BIO"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono text-sm uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Core academic topics covered under this category..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Badge Accent Color
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_PRESETS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`w-7 h-7 rounded-lg transition cursor-pointer ${
                        color === c ? 'ring-2 ring-offset-2 ring-indigo-600 scale-110' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                >
                  {editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation */}
      {deletingCategory && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6">
            <h3 className="font-display text-lg font-bold text-slate-900">Delete Category?</h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              Delete <span className="font-semibold text-slate-900">{deletingCategory.name}</span>?
              Books currently assigned to this category will remain in your collection and can be reassigned anytime.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeletingCategory(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteCategory(deletingCategory.id);
                  setDeletingCategory(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
              >
                Delete Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
