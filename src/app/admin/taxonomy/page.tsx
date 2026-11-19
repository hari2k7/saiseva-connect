import { query } from "@/lib/db";
import { requireSession } from "@/lib/auth";

type Wing = { id: number; name: string; sort_order: number; is_active: boolean };
type Category = { id: number; wing_id: number; name: string; sort_order: number; is_active: boolean };
type ActivityType = { id: number; category_id: number; name: string; sort_order: number; is_active: boolean };

export default async function AdminTaxonomyPage() {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const session = await requireSession();
  
  const [wings, categories, activityTypes] = await Promise.all([
    query<Wing>("SELECT * FROM wings ORDER BY sort_order ASC, name ASC"),
    query<Category>("SELECT * FROM categories ORDER BY sort_order ASC, name ASC"),
    query<ActivityType>("SELECT * FROM activity_types ORDER BY sort_order ASC, name ASC"),
  ]);

  return (
    <div className="max-w-7xl mx-auto p-4 py-8">
      <div className="flex justify-between items-end mb-6">
        <div>
          <h1 className="text-2xl font-bold text-maroon">Activity Taxonomy</h1>
          <p className="text-gray-600 mt-1">Read-only view of Wings, Categories, and Activity Types</p>
        </div>
      </div>

      <div className="space-y-8">
        {wings.map(wing => {
          const wingCategories = categories.filter(c => c.wing_id === wing.id);
          
          return (
            <div key={wing.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-bold text-gray-800 flex items-center">
                  <span className={`inline-block w-2 h-2 rounded-full mr-2 ${wing.is_active ? 'bg-green-500' : 'bg-red-500'}`}></span>
                  {wing.name} Wing
                </h2>
              </div>
              
              <div className="divide-y divide-gray-100">
                {wingCategories.length === 0 ? (
                  <div className="px-6 py-4 text-gray-500 italic text-sm">No categories found.</div>
                ) : (
                  wingCategories.map(category => {
                    const catActivityTypes = activityTypes.filter(a => a.category_id === category.id);
                    
                    return (
                      <div key={category.id} className="px-6 py-4">
                        <h3 className="font-semibold text-gray-700 mb-2 flex items-center">
                           <span className={`inline-block w-1.5 h-1.5 rounded-full mr-2 ${category.is_active ? 'bg-green-400' : 'bg-red-400'}`}></span>
                           {category.name}
                        </h3>
                        
                        <div className="pl-4">
                          {catActivityTypes.length === 0 ? (
                            <div className="text-gray-400 italic text-sm">No specific activity types.</div>
                          ) : (
                            <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                              {catActivityTypes.map(actType => (
                                <li key={actType.id} className="flex items-center text-sm text-gray-600 bg-gray-50 px-3 py-1.5 rounded border border-gray-100">
                                  <span className={`inline-block w-1 h-1 rounded-full mr-2 ${actType.is_active ? 'bg-green-300' : 'bg-red-300'}`}></span>
                                  {actType.name}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
