// Admin self-test for every AI service Campusly uses.
// Used by BOTH the admin-only edge function and the command-line script, so the checks and the
// configuration are the same everywhere. Reports never contain key values or image bodies.

import { apiKeyConfigured, chatProviders, describeKey, embedModel, env, parseModel, providerOrder, rerankModel, type ProviderId } from './config.ts';
import { collectFromProvider } from './chat.ts';
import { ProviderError } from './http.ts';
import { embed, parseDocumentImage, rerank } from './nvidia.ts';

export type TargetId = ProviderId | 'embed' | 'rerank' | 'parse';
export const ALL_TARGETS: TargetId[] = ['groq', 'gemini', 'nvidia', 'embed', 'rerank', 'parse'];

export interface TestReport {
  id: TargetId;
  label: string;
  model: string;
  endpoint: string;
  keyConfigured: boolean;
  key: string;
  /** true = key accepted, false = rejected, null = not tested (no key or no answer) */
  authenticated: boolean | null;
  endpointResponded: boolean;
  modelAccessible: boolean | null;
  responseMs: number | null;
  passed: boolean;
  error: string | null;
  checks: { name: string; ok: boolean; detail: string }[];
}

// A small picture of a notice, used for the Parse test and the vision tests.
export const SAMPLE_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAoAAAAC0CAIAAACL2wrmAAAkM0lEQVR42u3dezxX9x8H8OOeiEKUGNMqzaVWul+WTemqEimrzVLKaqVVEpa1kunyk7Sl0ZLVyk99q4Vuuq3WYkWipLuUyxchty+++P3hN4/vPp/vDd/v1xev5191fM75nnM+n3Pe53xuR6GxsZEBAAAA2VLEKQAAAEAABgAAQAAGAAAABGAAAAAEYAAAAEAABgAAQAAGAAAABGAAAAAEYAAAAEAABgAAQAAGAABAAAYAAAAEYAAAAARgAAAAQAAGAABAAAYAAAAEYAAAAARgAAAAQAAGAABAAAYAAEAABgAAAARgAAAABGAAAABAAAYAAEAABgAAAARgAAAABGAAAABAAAYAAEAABgAAQAAGAAAABGAAAAAEYAAAAEAABgAAQAAGAAAABGAAAAAEYAAAAJBqADY1NVVooaioKJEb8ff3F/SLffr0IRJv27ZNyB6y2ezQ0FAnJ6eBAwfq6OioqKioq6vr6elZWFhMmzZt7dq10dHRWVlZxFqWlpYKbcblciV7omg5OTmHDh368ssvhw0bZmJioqmpqaampq+vP2zYMHd39+jo6LKyMjEzTsg5Ly0tpXfvxIkTkiowvr6+gtJPnTq1pb9bX19/5cqVzZs3f/LJJwMHDtTV1VVVVe3du7e5ubm9vX1gYOCtW7eErC6DrBdyqqWRsxIpaQDQRspd6mirq6sDAgL27NlTV1fHu5zL5XI4nOLi4ocPH54/f75poaGhYVRU1OTJkzvK0d29ezc4OJjFYtXX1xN/KiwsLCwsTE1N/eWXX1RVVRcuXOjj42Nubi63xxIaGrp69eo+ffq0cTtcLjcqKio4OPjp06fEn4qKioqKirKysi5evMgwzJAhQ3x9fZ2dnRUUFJCzAIAqaEmqrKy0t7ffuXMnEX0Fyc3NffPmTYc4tPr6el9f3xEjRsTGxtL3aEJtbe3hw4fd3Nzk+YiqqqqEV2OIIy8vz9bWdtmyZXT0paWlpbm4uDg6Or579w45CwAIwJK0cePGGzdudL7j4nA4kydPDgoKamxs7EzHFRER8fLly1av/vz58+HDh9+8ebNFa50+fXr06NFv375FzgIAArBksNns8PDwzndcjY2Nixcvvnr1auc7tNra2oCAgNatW1FRMXv27Ly8vFasm5mZ6eLiIvJ1EzkLAB0gAPv5+TUKJYNKs3PnzhG3VBUVFW9v7+Tk5NLSUi6XW1pa+vjx45iYGC8vLzMzM3oLGRkZfHd++fLlRMrhw4cLOlJlZWXJnqi9e/fy7YKkoaGxZs2axMTEgoKC2trasrKyp0+fxsbGfv311wYGBh2ldB45cuThw4etWHHTpk0ZGRn08lmzZsXFxRUUFNTU1OTm5sbGxn788cd0ssTExL1798oy62lSzVl5uCQBoKt0wnrx4gWxZNu2bd7e3s3/1dbW1tbWHjBgwPz580NCQu7cubNv375u3brJ80GVl5cHBgbSy8eOHXvixIm+ffvyPm1oaWn179/fyckpJCQkJiamqeeRnGtoaPD392exWC1aKzc3NyIigliooKAQHh7u4eHRvKRv375OTk5OTk5bt27dvHkzkT44OHjFihXq6urIWQBAFTTTxv7PxBJra2sh6W1sbKKiohYsWCDPBxUZGVlYWEgf16VLl3jv0QQlJSVXV1d5HmfC2w/51KlTycnJLVo9PDy8pqaGWLhmzRre6Mvr22+/dXFxIRYWFBQcO3YMOQsACMBtRd+2fv75ZzG7Q8ut+Ph4euHBgwe7d+/eoY/LycmJ979CxgTzRb8CqqurC29ODgoKokcfJSYmImcBoGMH4MDAQCFD/qdOnSqDffj000+JJadOnTIzM1uzZk1sbGxWVla7d7pp6Ymqrq6mu/iOGzfOxsZGBvvTq1cv6Z2HNWvW8DZnXr58+cqVK4zY3a/u3r1LLJw+fXrPnj2FrPX++++PGTOGWHjt2rX2qq1px5yV2SUJAF3lDdjKymr69OnEwtevX+/du3f+/Pnm5uYaGhrDhg37+uuvT58+zeFw5P+IcnJy6IpW+jmjI9LQ0PDz82vdS3BOTg7vnFNNRo4cKXJFOk1eXh59hpGzAIAA3GJRUVGDBw8W9NeamprU1NR9+/bNnTtXX19/w4YNxcXF8nw4dBshwzD9+/fvHJm1fPlyU1PT5v8mJSWdPn1anBX55pqRkZHIFfv160cvLCoqQs4CAAJwW/Xu3Ts5OXn16tWqqqqMqD6ou3btsra2vnPnjtweTmlpKb1QS0urc2SWqqrqd999x7vE39+/oaFB5Ip850PW0NAQuaKmpqaYW0POAgACcItpamqGhoa+evUqJCTEzs5OeJeW3NzcmTNnyu17MN9GTbmaRrGNFi9e/OGHHzb/98GDB0ePHhW5Ft9AVVlZyYjReCwnYa/T5ywAyMtEHM0fP2D+PaCCoSYGYgTPGSRydV4GBgZeXl6XLl0qKyvLyMg4evTomjVr+M5fX1BQEBoaKrPMaNGJ0tPTo7fw7Nkz2exPSUmJ1IumouLWrVt5lwQEBIjsuM73tLx+/Vrkz/Gd95vv1qStfXNW0CUJAF3lDVhbW1v8lxj6T8K7vDZTVla2sLBwdXXds2dPZmbm9evXDQ0NiTRxcXHyeYqMjY3puvTLly93ptLp6Og4YsQIhmc2FXqGDYZq7qUfv8QZSUyn6dOnT7vMxNIVchYA5DcA06NcXr16xQjodEMH4NYNkpk4ceLu3bul+uYhQd27dx8/fjyx8M8//5TndmumVQNmeP+7devWqqoqIel79OhBD9dJSEgQ3pr78uXLv/76i1g4adIk5CwAdLkAPGjQIPoGxLcPDt8PHNH1yWfOnPH19RXZkEb/brsMRBHTjBkz6IXu7u7CQ1THMnnyZFtb2+b/5ufni/zAEf0J5+rq6i1btghZxcfHh27IaMdPQXeFnAUAOQ3A9BsAm82mqx+5XG5wcDD9DmRlZUXfgoOCgj744IPAwEA2my3od8+ePcvIQSugmJYtW0bv3v3796dMmSLkQ0D19fXHjh3rQLPtb9++nRGvN0CTFStWqKmpEQv37NkjqPp627ZtMTExDNVRoB0nIu0iOQuAACyPpk6dSndRXrVqVUBAwJMnT+rq6srLy69evTplypTbt28TyRwcHAR1wiosLPT39zc2Np4zZ05YWFhKSkpBQUFdXR2bzb558+bSpUuJoS8Mw1haWspt5vXo0YOYsKK5tmDAgAFr1669cuUKm83mcrnl5eXPnj07efLk6tWr+/Xr5+rq+ujRo45SRkePHu3g4CB++n79+i1dupSheup5eHg4ODgkJCQUFRXV1dXl5+ezWKxJkyZ9++239Ea8vb3bcd7HLpKzAF1do6SZmJgwLfz2GV8rV65s3RGlpqbSW2v1xPo//vij8P1s0TfphJ8oRowJNYmN1NfXOzo6tuK4Ro0a1ZaM49sLOjY2ViIFhs7B9PR0RUWBD4v07757987CwoJpw8SlXC5X5J5LMOvpUy3VnG1FSQMAiZPfccBbt27l+11e4TZs2DB06FBJ7YOJicmSJUvkugZDUfHIkSMTJ07s3I+JlpaWrq6uLXqD/P3334V8OEiIwYMH//e//xU+kg05CwCdeSKOXr16nTlz5r333hN/FVdX16CgIAnuAIvFkvNPAjMMo66ufvny5Q0bNtDf8+lMtmzZoqKiIn56MzOzu3fvjhs3rkW/MmfOnNu3b+vo6CBnAaBLz4RlaWmZkpKyePFikXfefv36HThw4OjRo4JeXGbOnHno0CE7OztlZWVGvM63SUlJw4YN6xC5qKysvGPHjtu3bzs6OgqpqmX+meXx888/73BfjTUzM6NbdhlR36C8evXqgQMHxJlIeciQIcePH2exWHI16WNXyFmALktZzvdPV1c3Ojo6KCgoNjb2zz//vH///tu3b8vKylRUVHr27GloaDhq1ChbW1sHBwfhQVpTU9PNzc3Nza2iouLGjRs3b958+PDh48eP2Wx2eXl5fX29pqamjo7Ohx9+aGNj4+zszDsJYkcxcuTIkydPvnr16tKlS3/88UdaWlpxcfHbt2/r6uq0tbWNjIw++uijSZMmOTg4iDlRibz59ttvo6KiqqurxV9FRUXFw8PD3d392rVrV69evXnz5uvXr9++fVteXq6tra2rq2tiYjJhwoRPPvmkpe/KyFkAaCMFkYM6AAAAgMHHGAAAABCAAQAAAAEYAAAAARgAAAAQgAEAABCAAQAAEIABAAAAARgAAAABGAAAABCAAQAAEIABAAAAARgAAAABGAAAABCAAQAAEIABAAAQgHEKAAAAEIABAAAQgAEAAAABGAAAAAEYAAAAEIABAAAQgAEAAAABGAAAAAEYAAAAEIABAAAQgAEAABCAAQAAAAEYAAAAARgAAAAQgAEAABCAAQAAAAEYAAAAARgAAAAQgEGynj59qvBvNjY2OC0AAHwpS3yLpqam2dnZgv6qpqamoaGhp6c3cOBAGxsbBweHjz76CNkAnUNOTk56enpGRkZGRkZ6enpmZmZNTQ1vgnnz5p04cULIFhobG1++fJnxj+fPn+fl5ZWUlFRXVzMMo6Wl1adPn6FDh37yySdOTk5aWloSv1r9/Py2bduGrOy4pFSEMjMzT548eeHChVevXrHZbDU1NX19fQsLi1mzZjk6Ovbs2VOq+zN16tQLFy609FRoaGhUVFTIe25JlomJSYt2wM7O7tmzZ40gf5YvX05k1rFjx4Skf/LkCZF++PDhXed0paeniyzt8+bNE76Rq1evinnhaGpqBgcH19XVSfZq9fPzQ8nv0CRehIqKipYuXaqoKLC6VFdXd//+/VLdH3t7+1ZENw0NDTnPrPavgk5MTBw7duzLly/x6AogvoqKio0bNzo7O9fW1uJsgJSKUG5u7vjx4yMjIxsaGgSlKS4u9vT09PT0bGxsRJFmOlwbcEFBwerVq3E9ALTU6dOnv//+e5wHkEYR4nA4dnZ2jx49Emc74eHh/v7+clWku3XrhgAsloSEhKKiIlwMHdoHH3xAVLDcuXMHp6XVJ9PHxycuLi4nJ4fD4ZSVlV25coVvRdzOnTvLyspwxkDiRWjLli2ZmZm8S4yNjePi4srLy/Pz84OCgpSUlHj/umPHjtTUVPkp0osWLWLkv8Ve2m3Aza1KXC63oKAgNjbWyMiI3pOrV6+i/aZDtwF3cRkZGUZGRlOnTt2wYcPhw4fv3r27f/9+poVtwDdu3HBycrp165agBJ999hl97Rw/fhxtwCDZIlRYWKiqqsqbRkVF5cGDB7xptm7dSmxn+vTp7VKkS0pKevTowbsFJSWlFy9eyHlmyTQAN+Pbn+3kyZNCNltbW3v8+PFly5ZZW1sbGBioqqpqaWm9//77c+fO3bdvX2lpqcjs+fnnn52cnCwsLHr16qWqqqqurm5kZGRtbW1nZ7dq1arw8PDU1FQul8u71rFjx4id/Oyzz1oXqOgeOs0dlOLj4+fMmWNkZNStW7f+/fu7uromJSXxrltdXR0ZGTlx4kQDA4Nu3bqZmpp+8cUXd+7caWlPqFu3bi1btmzgwIEaGhpaWlpWVlY+Pj7Z2dnEFtatWyf+A1xQUFDrOmFVVVUdPnzYzc3NwsKid+/eKioqWlpapqam06ZNCwwMFN4vT8gPpaene3l5DR48uEePHhoaGubm5qtXr6aPsdnff/8tvY5jhw4damkAFik3N1dBQUFILkj8ai0qKrp06dKOHTsWLlxoY2NjaGiooaGhpKSkrq5uYGAwbNiwJUuW/Pbbb9XV1dLOLwlej20/LiEHlZ+fv3nz5qFDhzb1DV6wYMHhw4eJxN98842g0+Xl5UUkPnr0qARv0WIWod27dxNp5syZQ6QpLS1VU1Mjwt7r169lX6SDgoKILbi4uMj/01L7BOC8vDyGX28sQduMjIw0NDQUEga0tbV/+OGHhoYGvqtHRUUJ6SXP69ChQ8Iv+EWLFkkwAJeXlzs7O/Pdky1btjSt+OjRIwsLCz6NB4qKwcHBYt4XOBzOsmXLGAEdBSMiImQZgBsaGkJCQnr37i2saURR0cXFhc1mi3/v43K53t7eRJ1YE3V19TNnznSOANzY2Kinp0dsNiAgQHpXq4GBgTglQVdX99dff5Vqfknwemz7cQkq7XFxccRYGhcXFw6HQxT43r1719bW8j1d7733Hm/Knj17Cnm4kV4RGjt2LJFm37599KbGjx9PJAsLC5Nxka6pqenbty+xheTkZPkPwO3TBnzv3j1iibKyMt8BwVwu19XVdenSpbm5uUI2WFZW5uPj4+DgQHefO3HihJubW2lpqUT2nH5Sa7W6ujpHR8fY2Fi+fw0ICNi3b9/Lly/HjRv34MEDOkFDQ8PGjRtPnjwpzg85OztHRETw/WtlZeWyZct++ukn2WR9TU2Ng4PD2rVrCwsLhSRraGiIiYkZOnSokCYl4hgXLly4Y8eO+vp6+q/V1dXOzs4PHz7sBA17tbW1dGF+//33233HiouLFy9evGvXLlnmlwSvR4kc119//eXo6Pju3TuimU9NTY14Ai4sLPz999/pLSQlJb169Yp3iaurq2Q7E4lThOrr6+m7tJWVFb01S0tLYklLe360vUgfOXKEeKmbOHHiiBEjGPSCJu6qbDabxWItXbqU+JOzs7OOjg69iqenJ/3YK0hcXBz9nufj4yPBQ5DgBX///v1Lly4JSeDr6ztr1qzi4mIhadatWydkeEDzD509e1Z4Gi8vr7S0NBmUATc3t7i4ODET5+bmzpgx4/Xr1+KcTEGPMs0XuWRLQnuJiYnhcrnEw2vrRklKw8aNG8UZDy2p/JJBABb/uDgczqJFiwQNofH09CRe9yMjI+lk9GlZsmSJ7ItQVlZWVVUVsSLfakh6oZgPzZIq0o2NjfTj0fr16xkMQ2oSGBjYNDGhkpKSgYHBvHnz3rx5w5vAzMwsJCSE4dc1miij6urqfn5+Dx8+rKyszMnJOXjwYJ8+fXgTREdH8zYwv3jx4tmzZ8y/Z1S5detWSUlJbW1tQUHB9evXf/jhh1GjRol5LHxrzKSkvLw8IyNDeJrs7Ozr16+Ls7VPP/00KSmpuro6Pz9/79693bt3J95Ivvnmm6Z/79q1S/yqvBZFNRaLdfz4cWLh/Pnz7927x+Fw8vLyQkJCiB3Ly8ujm8SY1va0F/7aLf/evHlD31mWLFlCXAXSMHHixLCwsL///pvNZtfV1VVXVz99+vSXX3754IMPiIfsnTt3yiy/2n49SvC4Hjx48Pz5c74RgmEYIyOj2bNn8y6/ePFiTk4OQ3WF4f2vtbX18OHDZV+E8vPzGX618fRCuva4oKBAlkU6Li6O6Ko9aNCgmTNnMh1l3rL2nQnL0dExPz+f76boOoT4+HgiTWpqqoqKCm+acePGNf81KSmJ2IKQZsXly5cTXe/ol++lS5dKqg24iYeHx7NnzyoqKhISEvjWATAM89VXX7148aK8vJzFYtFTtW3btk140xTDMKNHjyYanPjWXRNdHCU+E9aQIUOIBE5OTsRGTp06Rb/lpKenizzGppvprVu3qqurc3JyPD09+V6rHbcNOCcnZ+DAgcQGBwwYUFZWJtUeG/Pnz09LSxO0hfz8fE1NTd4t6OvriywYrcsvCV6PbT8uQQelp6cXFhaWnZ3N4XAePXoUHh6+YcOGRgFzQn3//fe820xOTiYShIaGSvDmLH4RYrFY9KFVVVXR2zx48CBDzTcsyyI9YcIEYgsHDhzoKF3W2zMA9+rV69y5c4K2Q1c8jhkzRpw4raioWFRU1NyDidjI+fPnxT8W+oL38PCQYACeP38+b5rNmzfTaRYuXMib5rvvvmOE9kPhe1+4ePEivdvDhg0jkoWEhEgvAPOdIfzJkyf0dugKie3bt4s8xpEjR3I4HN5kI0eOJNI0v9zLhgQDcGZmJtE3p6n2r43TuEpkGNKkSZPoihlp5JcEr8e2Hxffg+rVq9fjx4+FbJNoMTU1NeXtOurt7c37V1VV1eZbWdu1qAj9+uuvfNsF6JTR0dEMvzZ+2RTp27dvE1vQ19eXeJ+1zjkVZUlJiYODA32TavLHH38wVAcHBX6Il5iGhoa7d+82P0wRNSTTp0+3tbXdsGFDeHh4YmIiXQUkyzYnX19f3v8OHTqUTrNp0ybiKYShOqAJ/xU1NTVbW1uG3/zmDNVvUHrZfePGDfpRl6joa84jkevStm/fToyI+Pjjj1t6ruTT7du3x48fT/TNee+9965fv25mZsbIpOfX77//vnLlyo8//tjY2FhbW1tZWbn5Arx27RqRXpxJdSSSX228HiV+XN99992AAQOEJFi5ciXvf1++fHn58mVB9c9z5szhW+srgyKkoaHBN6zyPYf0DUdZWVk2RZpuF1i5cqX8T4DFSO9rSEwLewIvWbJES0tr3rx5DNUBh2nD3JbNb8Pe3t68z5UNDQ3Xrl3jvbR69+49YcKE+fPnz507lxh4LlXa2tpElSw9MkdHR4foeUiPp2r6qIgQJiYmfK+H/v37t6XxpqXosWeCblV0VObbIsWre/fu9PsK3Tol8lzJoYSEBGdnZ6JHzJAhQxISEoSPzZMUFovl5eXVokdVkYFTHvJLGsfFd04JXosXL960aRNvp9+DBw/a2dkxDJOSkkJ0WJFU96tWFCG+XyWqqakhumgwDMPhcOg7m2yK9NOnT4kWK3V19a+++orBXNB0pRaHw3nw4MGqVavoh9bly5e/ffuWWNiWgUO8wwDWr1/v4+MjpLNGYWEhi8VasGCBlZUV3wE/xOs136aRVuwkPR0Y8ULQFDsZalwWw6+Lh/CbHSNgBLCQ8yZx9M1L/B0TWRhMTU3pLKbPZxsni5e96Ojo2bNnEwXMzs7uxo0bsom+R44ccXJyamlFEd/BRdLIr1Zfj9I4LmNjY5EvrBoaGm5ubrxLTp061XT3I75TaWxsPHny5PYqQnz7QPGtAKAXCh9gLcEivXv3bqIAfPHFF/RjHIYh/f/q+vDDD8PCwn744QeGGmlHLxRz6gxGQM8y3kqqoKCgrKwsf3//ESNGED22eD1+/HjGjBm8D3T0swL9uMcwzIsXLxhJTBRO/xwdokQOOhL/flRZWSnOY68E3/hbvWMiC4O6ujrTrl3WpWHXrl1ubm7EI9fChQvj4+OJWfekpLKyctWqVdJ4amldfknqepTScQnqRMlQdaS8B1JTU3PkyBE6ALu5uQn5AqC0i5C5uTmdR8ToFUELhXziXYJFurCwkJhfTFFRsXkoBwKwQOvXr6dz6KeffiIGvNKPYHx7PPK1atUqhqpu3bp1a3JyclVV1aNHj86fP79//353d3ciKmRnZ/PWadCP5Gw2m34AlGrTadtlZ2fT780MwxD1XSIfXduInqrm6dOngmqWxHkeZzr1N9XXr1/f1HuW+fdw7aNHj8qsoeT8+fNEvYWiouKmTZvS09N5+6lK5EVNzId4iVyPUjoukQ2fzD8tLET3i4MHD6alpfH26lJQUPjyyy/bsQgpKSnRd2m+PUnv379PLOE7A4bEi/S+ffuIFgoHBwfhDfAIwP8v61u2bKGfSX/88Ufm30MUiDTnzp3j2wugpRfJoEGD7O3tV6xYERkZSc9KzTuNC/3ilZSUVFFRwfy7I5Wcf72ypqaG7k7SdBtiqI6pRE61/f27GT1l3ePHj+mHgKaMJpbQIw06sbq6us8//5yYiVdBQSE4ODgkJERmU080ZRCxxN3dffv27ZaWlryVJXQyKZHU9djux0W8Idy/f5/oa2lra9uW2c0kUoTofjn0xEHFxcXNPV6bbxpz5syRdpGuqqoi4gXDMC2aQ7dLf45w5syZgwcPFv5EY2xsTIyTefPmDVFMGWpMyzfffEPUZk+ePLlp9DDfVeh3Pt7r2dzcnKEaI+3t7bOysmprazMzM5csWSJoike5EhAQQLwEs1islJQUItmUKVMYoRXgfCfxFpOJiQk9DtjPz49YcvbsWXpowaxZs6R0Zu7cuUN0qrexsWnHnKqsrHRwcGiqk+R9aoyKiiLGqDAy6fzMiKo6/vHHH/kOMJMGSV2P7X5c06ZNI3oaEg+dbel+JakitHjxYqLB7ty5c0QvmdDQUOLGYm9vT/RukUaR/uWXX4ga01GjRtGP+JiIQ+DIQnr4dlOh503DdwLFqVOnxsXFsdlsLpdbVlb27Nmz06dP+/n5WVtbM/9MGse7kaYePf369Vu9enVMTExWVlZJSUldXV1RUdGFCxfo2pLmryA0ad0wjxZ9DUnIpBC8k4o0/vNtL4aa4kqc+QGmTJmSnJzM4XAKCgrCwsLojk62trbEb/3nP/9hqH7L9+7dEzSJvMiJOIhWriYLFixIS0urqanJz88PDQ2ld8zR0bGlP9QkLCyMfkaW3kQcraueOXXqlPB5SMQxY8YMaVyt9Dd81NTUwsPDCwoKKisrU1JS3Nzc+L6+XLp0SUr5JZHrUSLH1aJvf9Hoi4vh6S3Bd8oLMUmwCG3cuJGhOprFx8dXVFQUFBQEBgYSlWRKSkp3796V3v40/vNZW7oYxMbGNnZA7RaAa2pq6D5vZmZmxAcBiR6DjHizttIBWHwpKSm8q9O15R00AAunoqKSmppK/NatW7cYUV06W3SfbWhoEPT1J0EMDAzoj9MhAMsmALPZbL69pUSSXgCWyPUokeNqYwAuKSkRdGvy9PRsyx1YgkWourqarqoUYtOmTVLdnyYxMTEiAwcm4hBBVVV1zZo1xMLnz58TL0kRERELFy6U2V55eHgQXQ/Wrl1rbGwsZJWhQ4fSjSVyxdraWuTMqHv27KGnARkzZgz9qROmbZ+yiI6OpicAYQSPhYiLi6OnywEJVoDRXTQYnoHp/v7+wrcwduxYWbbQS+R6lIfj6tmz56JFi/j+SeJfX2i1bt26JSYm0jX/fK1YsSIwMFAGe0VPvuHl5dVBhzy050xYy5cvp8e97Nixg2gq+O2336KioqR9F+7WrZu/v//+/fuJ5T169Dh37pygAWpz5869cuWKnI88U1FROXHihLu7u5DvAQsavX7kyBF9fX3JnueEhIRdu3YJHzGpqKjo5OR079699m2R7fRKSkqEd3Ty9fX19vYW1E1m9uzZ8fHxgsZzS4Okrkd5OC56sAbDMFZWVnJV5g0NDW/evOnu7i5kTJSuru7+/fv3798vgx6C165dIz53qKOjIz+PLEwHmglLW1vbw8OD+JJUSkpKYmJi09QwDM/w6kWLFsXHxycmJiYlJb1+/bqkpITL5Wpra2tra/fs2VNfX9/S0tLKysra2pqoM3n+/Pm9e/fS0tLu3bv3/PnzkpKSkpKS0tLSptppQ0PDwYMH29razps3T9BYFwsLi8zMzL179545c+bJkyccDqdv375jx4794osviF5LcktNTS0yMtLNze3QoUN//PFHbm6ukpKSiYnJ9OnTV65cKeThZsiQIenp6QcOHLhw4cKjR4/evXvX9o7oCgoK69at8/T0jI2NvXLlyp07d9hsdmlpqbq6uo6Ojrm5+YQJE1xcXPjOUgkSlJmZWV5eLvKLN8HBwU5OTj/99FNTyVFWVjYwMBgzZoyrq+u0adNkv9uSuh7b/bgsLS0nTZpEjFAQ9KDcjnR1dSMjI9etW3fixImLFy9mZ2ez2Ww1NbWmu+7MmTPnzZvXlmkb2vj6u2LFipa2M8oPhQ43NxAwoqZnIwbDDR8+vKWfyIau4LPPPvvtt9+IhWlpac39GUHaIiIiPDw8GJ6GudzcXEnN/wwMqqABgJGzceEpKSkLFiygo6+enh4x9zgwUp7qhPl3FTqib5eijFMA0HX06dNHyCc3iFkSgZHaXCu5ubkRERHEZ3f5tgoDAjAAdHImJiZeXl44D1K1YsWKAwcO8P3Tp59+2iGnkgAGVdAA0AZ6enpnz56VWVcaYKjBCPTcioAADACdmYKCwuzZs+/fv4/W3/bSo0cPFos1aNAgnAoGVdAA0JkfuhUVtbS0evXqZWFhMXr0aIz4ai/q6upmZmb29vZr166lvw4OXeLxF8OQAAAAUAUNAACAAAwAAAAIwAAAAAjAAAAAgAAMAACAAAwAAAAIwAAAAAjAAAAAgAAMAACAAAwAAIAADAAAAAjAAAAACMAAAACAAAwAAIAADAAAAAjAAAAACMAAAACAAAwAAIAADAAAgAAMAAAACMAAAAAIwAAAAIAADAAAgAAMAAAACMAAAAAIwAAAAIAADAAAgAAMAACAAAwAAAAIwAAAAAjAAAAAgAAMAACAAAwAAAAIwAAAAAjAAAAAgAAMAACAAAwAAIAADAAAAAjAAAAACMAAAACAAAwAAIAADAAAAAjAAAAACMAAAACAAAwAAIAADAAAgAAMAAAACMAAAAAIwAAAAIAADAAA0JH9DwxRz/LPk/e/AAAAAElFTkSuQmCC';

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

function blank(id: TargetId, label: string, model: string, endpoint: string, keyEnv: string): TestReport {
  return {
    id, label, model, endpoint,
    keyConfigured: apiKeyConfigured(keyEnv),
    key: describeKey(keyEnv),
    authenticated: null, endpointResponded: false, modelAccessible: null,
    responseMs: null, passed: false, error: null, checks: [],
  };
}

/** Turns a thrown error into the report fields. */
function applyFailure(report: TestReport, error: unknown): void {
  if (error instanceof ProviderError) {
    report.error = error.message;
    switch (error.kind) {
      case 'auth': report.endpointResponded = true; report.authenticated = false; break;
      case 'unsupported': report.endpointResponded = true; report.authenticated = true; report.modelAccessible = false; break;
      case 'rate_limit': case 'server': case 'bad_request': case 'invalid_response':
        report.endpointResponded = true; break;
      default: report.endpointResponded = false; // timeout, network, no_key
    }
  } else {
    report.error = String((error as Error)?.message ?? error).slice(0, 300);
  }
}

function markOk(report: TestReport, ms: number): void {
  report.endpointResponded = true;
  report.authenticated = true;
  report.modelAccessible = true;
  report.responseMs = ms;
}

async function testChat(id: ProviderId): Promise<TestReport> {
  const cfg = chatProviders()[id];
  const report = blank(id, cfg.label, cfg.model, `${cfg.endpoint} (${cfg.protocol === 'gemini' ? 'streamGenerateContent' : 'chat/completions'})`, cfg.apiKeyEnv);
  if (!report.keyConfigured) { report.error = `${cfg.apiKeyEnv} is not set.`; return report; }
  const started = Date.now();
  try {
    const text = await collectFromProvider(cfg, [
      { role: 'system', text: 'You are a connection test. Answer in one short sentence.' },
      { role: 'user', text: 'Reply with the word READY and nothing else.' },
    ]);
    markOk(report, Date.now() - started);
    report.checks.push({ name: 'Streaming text answer', ok: text.trim().length > 0, detail: `Received ${text.trim().length} characters.` });
    if (cfg.capabilities.vision) {
      try {
        const seen = await collectFromProvider(cfg, [
          { role: 'user', text: 'Read the words in this image. Answer with the text only.', images: [{ mime: 'image/png', base64: SAMPLE_PNG_BASE64 }] },
        ]);
        const ok = /fustech/i.test(seen);
        report.checks.push({ name: 'Reads an image', ok, detail: ok ? 'Recognised the sample notice.' : 'Answered but did not recognise the sample text.' });
      } catch (error) {
        report.checks.push({ name: 'Reads an image', ok: false, detail: String((error as Error).message).slice(0, 200) });
      }
    } else {
      report.checks.push({ name: 'Reads an image', ok: true, detail: 'Not applicable: this model is text-only, so pictures are sent to the next provider.' });
    }
    report.passed = report.checks.every((c) => c.ok);
    if (!report.passed) report.error = report.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.detail}`).join(' ');
  } catch (error) {
    applyFailure(report, error);
  }
  return report;
}

async function testEmbed(): Promise<TestReport> {
  const cfg = embedModel();
  const report = blank('embed', cfg.label, cfg.model, cfg.endpoint, cfg.apiKeyEnv);
  if (!report.keyConfigured) { report.error = `${cfg.apiKeyEnv} is not set.`; return report; }
  const started = Date.now();
  try {
    const [q] = await embed(['What are the admission requirements for FUSTECH?'], 'query');
    const ms = Date.now() - started;
    markOk(report, ms);
    report.checks.push({ name: `Vector length is ${cfg.dimensions}`, ok: q.length === cfg.dimensions, detail: `Received ${q.length} numbers.` });
    report.checks.push({ name: 'All numbers are valid', ok: q.every((n) => Number.isFinite(n)), detail: 'Checked every value.' });
    const [related, unrelated] = await embed(
      ['Admission into FUSTECH requires JAMB and O-level results.', 'The recipe needs two cups of rice and a pinch of salt.'],
      'passage',
    );
    const near = cosine(q, related), far = cosine(q, unrelated);
    report.checks.push({ name: 'Related text scores higher than unrelated text', ok: near > far, detail: `related ${near.toFixed(3)} vs unrelated ${far.toFixed(3)}` });
    report.passed = report.checks.every((c) => c.ok);
    if (!report.passed) report.error = report.checks.filter((c) => !c.ok).map((c) => c.name).join('; ');
  } catch (error) {
    applyFailure(report, error);
  }
  return report;
}

async function testRerank(): Promise<TestReport> {
  const cfg = rerankModel();
  const report = blank('rerank', cfg.label, cfg.model, cfg.endpoint, cfg.apiKeyEnv);
  if (!report.keyConfigured) { report.error = `${cfg.apiKeyEnv} is not set.`; return report; }
  const started = Date.now();
  try {
    const passages = [
      'The school fees for the new session can be paid through the university payment portal.',
      'The campus football pitch is open every evening for students.',
      'Weather in Epe is usually warm and humid in the rainy season.',
    ];
    const ranked = await rerank('How do I pay my school fees?', passages);
    markOk(report, Date.now() - started);
    report.checks.push({ name: 'Returns a score for each passage', ok: ranked.length === passages.length, detail: `${ranked.length} scores: ${ranked.map((r) => r.score.toFixed(2)).join(', ')}` });
    report.checks.push({ name: 'Scores are valid numbers', ok: ranked.every((r) => Number.isFinite(r.score)), detail: 'Checked every score.' });
    report.checks.push({ name: 'Most relevant passage ranked first', ok: ranked[0]?.index === 0, detail: `Top passage index: ${ranked[0]?.index}` });
    report.passed = report.checks.every((c) => c.ok);
    if (!report.passed) report.error = report.checks.filter((c) => !c.ok).map((c) => c.name).join('; ');
  } catch (error) {
    applyFailure(report, error);
  }
  return report;
}

async function testParse(): Promise<TestReport> {
  const cfg = parseModel();
  const report = blank('parse', cfg.label, cfg.model, cfg.endpoint, cfg.apiKeyEnv);
  if (!report.keyConfigured) { report.error = `${cfg.apiKeyEnv} is not set.`; return report; }
  const started = Date.now();
  try {
    const page = await parseDocumentImage(base64ToBytes(SAMPLE_PNG_BASE64), 'image/png');
    markOk(report, Date.now() - started);
    report.checks.push({ name: 'Returns text for the sample page', ok: page.text.length > 0, detail: `${page.text.length} characters. Response fields: ${page.rawKeys.join(', ') || 'plain text'}` });
    report.checks.push({ name: 'Text matches the sample page', ok: /fustech/i.test(page.text), detail: /fustech/i.test(page.text) ? 'Found "FUSTECH".' : 'The word FUSTECH was not found.' });
    report.passed = report.checks.every((c) => c.ok);
    if (!report.passed) report.error = report.checks.filter((c) => !c.ok).map((c) => c.name).join('; ');
  } catch (error) {
    applyFailure(report, error);
  }
  return report;
}

export async function runTest(target: TargetId): Promise<TestReport> {
  if (target === 'embed') return testEmbed();
  if (target === 'rerank') return testRerank();
  if (target === 'parse') return testParse();
  return testChat(target);
}

export async function runAllTests(): Promise<{ order: ProviderId[]; reports: TestReport[]; environment: string }> {
  const reports: TestReport[] = [];
  for (const t of ALL_TARGETS) reports.push(await runTest(t)); // one at a time: kind to rate limits
  return { order: providerOrder(), reports, environment: env('SUPABASE_URL') ? 'deployed backend' : 'local' };
}
